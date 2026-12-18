#!/usr/bin/env python3
import os, sys, json, re, hmac, hashlib, getpass
import urllib.request, urllib.error, subprocess, tempfile, shutil
from pathlib import Path
from datetime import datetime

BASE = "https://peepip-travel.onrender.com"
HOME = Path.home()
CONFIG = HOME / ".config" / "peepip-travel-backup"
KEY_FILE = CONFIG / "backup.key"
SCRIPT = Path(__file__).resolve()
LOG = CONFIG / "backup.log"
DEST = HOME / "storage" / "shared" / "PEEPIP TRAVEL BACKUP"

def request_json(path, data=None, headers=None):
    body = None if data is None else json.dumps(data).encode()
    h = {"Content-Type": "application/json"}
    if headers:
        h.update(headers)
    req = urllib.request.Request(BASE + path, data=body, headers=h, method="POST" if data is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:500]
        raise RuntimeError("HTTP " + str(e.code) + ": " + detail)

def install_schedule():
    CONFIG.mkdir(parents=True, exist_ok=True)
    CONFIG.chmod(0o700)

    crontab = shutil.which("crontab")
    if not crontab:
        raise RuntimeError("crontab नहीं मिला। cronie इंस्टॉल करें।")

    result = subprocess.run([crontab, "-l"], capture_output=True, text=True)
    old = result.stdout.splitlines() if result.returncode == 0 else []

    line = "*/15 * * * * " + shutil.which("python") + " " + str(SCRIPT) + " sync >> " + str(LOG) + " 2>&1"
    lines = [x for x in old if str(SCRIPT) not in x]
    lines.append(line)

    subprocess.run([crontab, "-"], input="\n".join(lines) + "\n", text=True, check=True)

    try:
        check = subprocess.run(["pgrep", "-x", "crond"], capture_output=True)
        if check.returncode != 0:
            subprocess.Popen(["crond"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    except FileNotFoundError:
        subprocess.Popen(["crond"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)

def setup():
    CONFIG.mkdir(parents=True, exist_ok=True)
    CONFIG.chmod(0o700)

    if not DEST.parent.exists():
        raise RuntimeError("मोबाइल स्टोरेज उपलब्ध नहीं है।")

    if KEY_FILE.exists():
        old_key = KEY_FILE.read_text().strip()
        if not re.fullmatch(r"[a-f0-9]{64}", old_key):
            raise RuntimeError("पुरानी Backup Key अमान्य है।")
        print("पुरानी Backup Key सुरक्षित रखी जाएगी।")
    else:
        old_key = None

    gmail = input("Owner Gmail: ").strip()
    password = getpass.getpass("Owner Password (स्क्रीन पर नहीं दिखेगा): ")

    if not gmail or not password:
        raise RuntimeError("Owner Gmail और Password जरूरी हैं।")

    login = request_json("/api/login", {
        "role": "owner",
        "id": gmail,
        "password": password
    })

    token = login.get("token")
    if not login.get("success") or not token:
        raise RuntimeError("Owner Login सफल नहीं हुआ।")

    result = request_json(
        "/api/owner/backup/create-key",
        {},
        {"x-auth-token": token}
    )

    new_key = result.get("backupKey", "")
    if not result.get("success") or not re.fullmatch(r"[a-f0-9]{64}", new_key):
        raise RuntimeError("सर्वर ने नई Backup Key स्वीकार नहीं की।")

    archive = None
    temp_key = CONFIG / "backup.key.new"

    if temp_key.exists():
        raise RuntimeError("पुरानी अधूरी नई-Key फाइल मिली; पहले जाँच जरूरी है।")

    try:
        fd = os.open(str(temp_key), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(new_key + "\\n")
            f.flush()
            os.fsync(f.fileno())

        if KEY_FILE.exists():
            archive = CONFIG / (
                "backup.key.previous_" +
                datetime.now().strftime("%Y%m%d_%H%M%S")
            )
            if archive.exists():
                raise RuntimeError("पुरानी Key Archive पहले से मौजूद है।")
            os.replace(KEY_FILE, archive)

        os.replace(temp_key, KEY_FILE)
        KEY_FILE.chmod(0o600)

    except Exception:
        if temp_key.exists():
            temp_key.unlink()
        if archive and archive.exists() and not KEY_FILE.exists():
            os.replace(archive, KEY_FILE)
        raise

    del password
    del new_key
    del token

    install_schedule()
    print("Owner अनुमति सुरक्षित हुई। 15 मिनट का ऑटो-सिंक चालू है।")
    sync()

def record_items(db):
    for category, value in db.items():
        if category in ("resetOtps", "mobileBackupKeyHash", "mobileBackupKeyCreatedAt"):
            continue

        if isinstance(value, list):
            for item in value:
                if isinstance(item, dict):
                    ident = item.get("id") or item.get("rideId") or item.get("requestId")
                else:
                    ident = None
                yield category, str(ident or ""), item

        elif category == "wallets" and isinstance(value, dict):
            for wallet_type, wallet_map in value.items():
                if isinstance(wallet_map, dict):
                    for ident, item in wallet_map.items():
                        yield category + "_" + wallet_type, str(ident), item
                else:
                    yield category + "_" + wallet_type, wallet_type, wallet_map

        elif isinstance(value, dict):
            yield category, category, value

        else:
            yield category, category, value

def sync():
    if not KEY_FILE.exists():
        raise RuntimeError("Backup key नहीं मिली। पहले setup चलाएँ।")

    key = KEY_FILE.read_text().strip()
    if not re.fullmatch(r"[a-f0-9]{64}", key):
        raise RuntimeError("Backup key फाइल अमान्य है।")

    if not DEST.is_dir():
        DEST.mkdir(parents=True, exist_ok=True)

    response = request_json(
        "/api/backup/export",
        {},
        {"x-peepip-backup-key": key}
    )

    if not response.get("success") or not isinstance(response.get("database"), dict):
        raise RuntimeError("वेबसाइट से सही डेटाबेस नहीं मिला।")

    db = response["database"]
    hmac_key = hashlib.sha256(bytes.fromhex(key) + b"PEEPIP-TRAVEL-BACKUP-HMAC").digest()
    env = os.environ.copy()
    env["PEEPIP_BACKUP_KEY"] = key

    saved = 0
    skipped = 0

    with tempfile.TemporaryDirectory(dir=str(CONFIG)) as td:
        tempdir = Path(td)
        for category, ident, record in record_items(db):
            canonical = json.dumps(record, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
            content_hash = hashlib.sha256(canonical).hexdigest()
            identity_hash = hashlib.sha256((category + ":" + ident).encode()).hexdigest()[:16]
            safe_category = re.sub(r"[^A-Za-z0-9_-]", "_", category)[:40]

            filename = safe_category + "__" + identity_hash + "__" + content_hash[:24] + ".json.enc"
            encrypted_path = DEST / filename
            mac_path = DEST / (filename + ".hmac")

            if encrypted_path.exists() and mac_path.exists():
                existing_mac = mac_path.read_text().strip()
                actual_mac = hmac.new(hmac_key, encrypted_path.read_bytes(), hashlib.sha256).hexdigest()
                if hmac.compare_digest(existing_mac, actual_mac):
                    skipped += 1
                    continue

            payload = json.dumps({
                "category": category,
                "recordId": ident,
                "record": record
            }, ensure_ascii=False, sort_keys=True).encode()

            plain = tempdir / "plain.json"
            encrypted = tempdir / "record.enc"
            plain.write_bytes(payload)
            plain.chmod(0o600)

            subprocess.run([
                "openssl", "enc", "-aes-256-cbc", "-salt",
                "-pbkdf2", "-iter", "200000",
                "-pass", "env:PEEPIP_BACKUP_KEY",
                "-in", str(plain), "-out", str(encrypted)
            ], env=env, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

            ciphertext = encrypted.read_bytes()
            mac = hmac.new(hmac_key, ciphertext, hashlib.sha256).hexdigest()

            temp_enc = DEST / (filename + ".tmp")
            temp_mac = DEST / (filename + ".hmac.tmp")
            temp_enc.write_bytes(ciphertext)
            temp_mac.write_text(mac + "\n")
            os.replace(temp_enc, encrypted_path)
            os.replace(temp_mac, mac_path)
            saved += 1

    print(datetime.now().isoformat(timespec="seconds"),
          "नए/बदले रिकॉर्ड:", saved,
          "| पहले से सुरक्षित:", skipped)

    if saved == 0:
        print("कोई नया या बदला हुआ रिकॉर्ड नहीं मिला।")

def main():
    CONFIG.mkdir(parents=True, exist_ok=True)
    CONFIG.chmod(0o700)

    if len(sys.argv) < 2 or sys.argv[1] == "setup":
        setup()
    elif sys.argv[1] == "sync":
        sync()
    else:
        print("उपयोग: python peepip_mobile_backup.py setup|sync")
        sys.exit(2)

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("BACKUP ERROR:", str(e), file=sys.stderr)
        sys.exit(1)
