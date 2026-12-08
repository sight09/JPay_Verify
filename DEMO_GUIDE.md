# Demo Guide & 5-Minute Hackathon Pitch — JimmaPay Verify

## 1. Quick Start for Judges

### Seeded Accounts
- **Student:** `abebe.bikila@ju.edu.et` / `Student@Jimma2026!`
- **Vendor (Cafeteria):** `cafeteria@ju.edu.et` / `Vendor@Jimma2026!`
- **Admin:** `admin@jimmapay.edu.et` / `Admin@Jimma2026!`

*(All three have one-click sign-in buttons on `/login`.)*

---

## 2. Two-Device Live QR Workflow (Laptop + Phone)

1. Start JimmaPay Verify (`npm run dev` on `0.0.0.0:3000` or via your local network IP `http://<LAN-IP>:3000`, setting `APP_URL=http://<LAN-IP>:3000` in `.env`).
2. **Device 1 (Vendor Laptop):** Sign in at `/login` as **Vendor (Campus Cafeteria)** → open `/vendor` → click **Beyaynetu Lunch Special (95.00 ETB)** → click **Generate Order & QR Code**.
3. **Device 2 (Student Phone):** Open `http://<LAN-IP>:3000/student`, sign in as **Student**, tap **Scan with Device Camera**, and point the phone at the vendor's QR code.
4. **Student Phone:** Inspect verified vendor details → click **1. Get Open Payments Quote** → click **2. Authorize via Wallet (GNAP)** → click **Approve Grant** on `/wallet-consent`.
5. **Both Devices:** Student receives a **Verified Digital Receipt**; Vendor clicks **Refresh** or **Verify Incoming Payment** on `/vendor` and sees the order transition to **Verified & Paid** (`PAID`) with full audit evidence.

---

## 3. Five-Minute Hackathon Presentation Script

1. **The Campus Payment Problem (0:00–0:45):**
   - At Jimma University cafeterias and stationery shops, peak-hour queues make manual bank transfer verification impossible. Vendors rely on student phone screenshots.
2. **Why Screenshots Fail (0:45–1:15):**
   - Screenshots can be edited, reused from yesterday, or shown for a failed/pending transfer. Even an HTTP 200 on the student's device does not prove the vendor received the money.
3. **JimmaPay Verify Solution (1:15–1:45):**
   - *"Verify the Payment. Release with Confidence."*
   - Core rule: **An order NEVER becomes `PAID` until the vendor-side Open Payments Incoming Payment is independently verified.**
4. **Technical Open Payments Architecture (1:45–2:30):**
   - Explain the 5 layers clearly:
     - **Open Payments:** Standardized REST APIs for Wallet Addresses, Incoming Payments, Quotes, and Outgoing Payments.
     - **GNAP (RFC 9635):** Scoped delegated authorization where the student approves consent directly with their wallet provider—JimmaPay never touches wallet PINs.
     - **Rafiki:** Open-source Account Servicing Entity (ASE) software implementing Open Payments and ILP peering (e.g., Cloud Nine Wallet ↔ Happy Life Bank).
     - **Interledger (ILP):** Packet-level settlement protocol connecting distinct wallet providers.
     - **JimmaPay Independent Verification Engine:** Our 9-point server-side verifier + atomic PostgreSQL consumption lock (`consumedByOrderId`).
5. **Live QR Payment Demo (2:30–3:30):**
   - Show Vendor creating order → Student scanning QR → Quote → GNAP Consent → Verified Receipt & Vendor Dashboard update.
6. **Failure Scenario Demonstration (3:30–4:15):**
   - Open `/demo` and execute:
     - **Scenario 6 (Wrong Vendor)** → Rejected (`REJECTED_VENDOR_MISMATCH`)
     - **Scenario 8 (Partial Payment)** → Marked `PARTIAL`, goods held
     - **Scenario 5 (Network Interruption)** → Marked `NOT_CONFIRMED` (never defaults to `PAID`)
     - On `/pay/[token]`, click **Test Unauthorized PAID Override** → blocked with `403 Forbidden` and logged to Admin Audit Trail.
7. **Local Impact & Future Opportunities (4:15–5:00):**
   - Reduces vendor disputes across Jimma University cafeterias, print hubs, and mini-markets; adaptable to every Ethiopian university; ready for licensed ETB mobile-money / bank ASE adapters via Open Payments.
