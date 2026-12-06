# PEEPIP TRAVEL - COMPLETE MASTER SPECIFICATION & PROJECT FILE
Live URL: https://onrender.com
GitHub: https://github.com
Owner UPI: 7587464644@ybl

1. RATES:
- Bike (1 Seat): 1-5 km = Rs 55 | 5-8 km = Rs 55 + Rs 8/km | 8 km+ = Rs 7/km
- Auto (Seat Option): 1 Seat (1-5 km) = Rs 55 (5 km+ Rs 10/km) | Customer can select 1, 2, or 3 Seats
- Cars (4 Seat): Rs 20/km
- Transport / Parcel: Rs 20/km

2. COMMISSION SPLIT (30% Total Cut):
- Owner: 20%
- Admin: 10%
- Rider: 70%

3. MAP & BOOKING FEATURES:
- Local Leaflet (/leaflet.css, /leaflet.js) + Google Maps Hindi/English Roadmap & Satellite Hybrid
- Blue Pulsing GPS Dot with 3-second server sync (/api/update-location)
- Tap anywhere on map -> Pin + OSRM Blue Road Route Line + KM distance + Fare + "Book Ride Here" button
- Quick KM Distance Board for Pakhanjur, Premnagar, Kapsi, Bhanupratappur, Kanker & all places
- Multi-user live tracking on Customer & Control panels

4. RIDE FLOW, PAYMENT, RATING & SECURITY:
- Active ride details & user data stay locked on screen until ride is COMPLETED
- Customer Instant Cancel Ride button (before ON_TRIP)
- Ride ACCEPT permission restricted strictly to Rider role
- Payment options: Cash + Online UPI (PhonePe/GPay/Paytm + Live QR on 7587464644@ybl)
- Post-ride 5-Star Rating & Feedback form for Customer -> Live Dashboard for Owner & Admin
- Network-First Service Worker + bash deploy.sh auto-version deployment
