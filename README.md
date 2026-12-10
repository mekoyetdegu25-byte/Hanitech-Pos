# HaniTech POS System

Cloud-first restaurant POS starter application for `hanitech-pos-system`, using Firebase Web SDK 11.6.1, Firestore realtime listeners and transactions.

## Included
- Admin email/password authentication with admin custom claim
- Waiter and kitchen PIN authentication through callable Cloud Functions (PINs are salted + scrypt hashed in a server-only collection; never stored in plaintext)
- Menu management with category CRUD, item editing, photo upload/URL, search/filter, availability and printable table QR links
- Customer QR ordering (`?table=T-01`), waiter call and bill request
- Order management and payment settlement (cash, Telebirr, bank)
- Income/expense reporting by day/month/year
- Staff records, advances, monthly payroll and salary expenses
- Kitchen order queue
- Amharic/English language selector

## Requirements
- Node.js 20+
- Firebase project with Authentication (Email/Password), Firestore and Cloud Functions enabled
- Firebase CLI: `npm install -g firebase-tools`

## Setup
1. In Firebase Console, select project `hanitech-pos-system`.
2. Enable Authentication > Sign-in method > Email/Password.
3. Create a Firestore database.
4. Create your first admin user under Authentication > Users.
5. In the project root, run `firebase login` and `firebase use hanitech-pos-system`.
6. Deploy Firestore rules: `firebase deploy --only firestore:rules`.
7. Deploy callable functions:
   ```bash
   cd functions
   npm install
   cd ..
   firebase deploy --only functions
   ```
8. Assign the admin custom claim to your admin account. On a trusted machine, install firebase-admin in the root or use a separate one-time Node environment, set `GOOGLE_APPLICATION_CREDENTIALS` to a service account JSON downloaded securely from Firebase Console, then run:
   ```bash
   npm install firebase-admin
   GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json node scripts/set-admin-claim.js admin@example.com
   ```
   Do not upload the service account JSON to hosting, source control, or this ZIP.
9. Host the root directory using Firebase Hosting or another static host. For Firebase Hosting:
   ```bash
   firebase init hosting
   firebase deploy --only hosting
   ```
   Set public directory to `.` and configure SPA fallback only if desired. Serve over HTTPS; ES modules do not work reliably from `file://`.

## Menu management update
- Menu photos selected from a device are resized and compressed in the browser before being saved with the menu item in Firestore. Keep photos reasonably small; this avoids requiring a separate Storage bucket/rules deployment.
- Menu categories are stored in the `menuCategories` collection. The updated `firestore.rules` includes admin-only writes for this collection; deploy the updated rules with `firebase deploy --only firestore:rules` before using category management.
- Existing menu categories are still shown. Use the **Manage** action beside an existing category to register it for rename/delete management.

## First use
- Sign in as the admin account after the custom claim is assigned.
- Add Waiter, Cashier and Kitchen staff from Staff. Each staff member needs a unique Staff ID and 4-digit PIN.
- Add menu items and tables. Print each table's QR code and place it on the table.
- Customer scans the QR and sends orders. Staff can manage orders and settle bills.

## Important security and production checklist
This is a deployable application foundation, not a certified or audited production system. Before using with real payments:
- Review Firestore rules against your exact operating model and test with the Firebase Emulator Suite.
- The current public QR flow permits anonymous order creation and service-call creation; add App Check, rate limiting and server-side validation before public launch.
- Create a Cloud Function to atomically pay salary + write expense + update staff advance/monthly-paid state. The current UI writes these as separate Firestore operations; do not rely on it for payroll accounting until this is made atomic.
- Add server-side settlement aggregation and idempotency keys. Validate role permissions for every callable and every Firestore write.
- Add alert subscriptions/sound policy, tax/service-charge handling, refunds, voids, receipt printing, inventory, and audit logs if required.
- Restrict public table reads to only the required table/menu fields using a server-backed QR token design if table data is sensitive.
- Never store raw PINs or service-account keys in Firestore or client files.
- Firestore rules must be deployed; client code alone is not security.

## Visual theme
The interface uses the HaniTech HY reference layout: charcoal vertical navigation, gold active states and actions, pale silver-gray workspace, compact white KPI cards, chart panels, food photography on menu cards, and a photo-led split login screen. Layout breakpoints cover desktop, tablet, and mobile widths.


### Menu varieties and add-ons
- Each menu item can define varieties using one `Name:Price` entry per line (for example `Small:100`). A selected variety replaces the base item price.
- Each menu item can define optional add-ons using one `Name:Extra price` entry per line (for example `Extra cheese:30`). Selected add-on prices are added to the variety/base price.
- POS order creation and the customer QR menu both support variety and add-on selection. The chosen options and prices are saved with the order and shown on the kitchen queue.
