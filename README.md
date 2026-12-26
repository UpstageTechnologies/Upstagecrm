# Upstage CRM — Mobile App for Upstage POS (`Upstagekadai`)

Native React Native CRM mobile application (Android & iOS) built for **Upstage POS** (`/Users/upstage_1/Desktop/Upstagekadai`), connected directly to the production **`scaner-billing`** Firebase database (with fallback support for **`login-form-9111e`** CRM administrator accounts).

## Features
- **Home Hub**: Layered royal-purple wallet-style revenue/khata/profit hero card with privacy toggle, Quick Customers row (`+ Add` + pastel customer avatars), Latest Transactions cards (`+₹` / `-₹`), Live Operational Alerts, and Store Operations grid.
- **Statistics**: Interactive SVG daily revenue trend chart, payment mode breakdown (`UPI`, `CASH`, `CARD`, `ONLINE`, `CREDIT`), Top VIP Customers, and Best Selling Products.
- **Quick CRM Center FAB**: Instant phone/name lookup, priority Khata dues, add customer, and quick shortcuts.
- **Customers & Khata 360°**: Full search & filter (`All`, `Khata Due`, `VIP`, `Online`, `Inactive 30d`), Customer 360° profile with `POS Bills`, `Orders`, and `Khata Ledger`, atomic Khata payment collection, loyalty points adjustment, tag/limit editing, and 1-tap WhatsApp Khata reminders.
- **Activity & Operations**: Real-time Orders Queue with status updates, Inventory & Low Stock alerts, Supplier Purchases, Store Open / Online Storefront toggles, Staff directory, and Master Admin multi-shop inspection.

## Running the App
```bash
# 1. Start Metro bundler
npm start

# 2. Run on Android
npm run android

# 3. Run on iOS (run `cd ios && pod install && cd ..` first if Pods not yet installed)
npm run ios
```
# Upstagecrm
