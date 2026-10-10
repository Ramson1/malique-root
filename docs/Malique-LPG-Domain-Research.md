# LPG (Cooking Gas) Station Operations Research
## Malique Oil and Gas Limited — ERP / Delivery Platform Planning

**Date:** August 2025  
**Purpose:** Domain research for comprehensive ERP and delivery management platform development

---

## 1. LPG Cylinder Sizes Common in Nigeria

### Standard Cylinder Sizes

| Cylinder Size | Target Market | Approx. New Cylinder Price (₦) | Price Per Kg (₦) |
|---|---|---|---|
| **3 kg** | Students, single occupants | 12,000 – 15,000 (often bundled with stove) | ~₦1,577 |
| **5 kg** | Small households, single-pot cooking | 18,000 – 22,000 | ~₹1,577 |
| **6 kg** | Popular residential size, portable | 20,000 – 25,000 | ~₹1,600 |
| **12.5 kg** | **Most common** — average to large households | 35,000 – 45,000 | ~₹1,621 |
| **25 kg** | Large households, small food businesses | 55,000 – 70,000 | ~₹1,621 |
| **50 kg** | Commercial kitchens, hotels, industrial | 95,000 – 120,000 | ~₹1,621 |

### Key Pricing Data (NBS Official — August 2025)
- **12.5 kg refill:** ₦21,010.56 average (June 2025), up from ₦20,709.11 in May 2025 (+1.46%)
- **5 kg refill:** ₦7,886 average (April 2025)
- **Price per kg range:** ₦1,500 – ₦1,650 depending on location and cylinder size
- **Year-on-year increase:** 5kg up 20.91%, 12.5kg up 29.61% (as of spring 2025)
- **Regional variation:** Southeast zone saw steepest increases (+34.6% for 5kg); North-central had smallest growth (+13.6%)
- **Cheapest states for refill:** Delta, Bauchi, Borno, Benue tend to be below national average

### Wholesale / Depot Prices (August 2025)
- 20 Metric Ton (MT) batch from Greenville PH: ₦19,700,000
- 20 MT batch from NAVGAS: ₦19,000,000
- 20 MT batch from ARDOVA: ₦19,100,000
- International butane benchmark: ~$478–495 per MT

### ERP Implications
- System must support **6 standard cylinder sizes** as product SKUs
- Pricing engine should handle **per-kg pricing** (same rate across sizes) plus **cylinder deposit/exchange fees**
- Regional price variation support for multi-branch operations
- Track both **refill transactions** and **new cylinder sales** separately

---

## 2. Gas Station Operations — Workflow

### Typical LPG Refilling Station Setup

**Core Equipment:**
- **Bulk storage tank(s):** Vertical or horizontal (common sizes: 2.5 MT, 5 MT, 10 MT, 25 MT)
- **LPG skid unit:** Mobile or fixed, integrates tank + filling system
- **Filling scales:** Electronic weighing scales for each filling point (critical for accuracy and customer trust)
- **Compressor:** For transferring LPG from storage to cylinders
- **Liquid pump:** Moves LPG from bulk tank to filling manifold
- **Filling carousels / multi-head fillers:** For higher-volume stations
- **Piping, valves, filters, hoses**
- **Safety equipment:** Fire extinguishers, hydrants, gas leak detectors, emergency shutdown systems

**Station Layout Types:**
1. **Mini gas plant / skid station** (2.5–5 MT tank) — neighborhood-level, lower capital
2. **Standard refilling station** (10–25 MT tank) — full-service with multiple filling points
3. **Mobile skid unit** — portable, used for delivery operations or remote areas

### Customer Refill Workflow (Walk-In)

```
1. Customer arrives with empty cylinder
2. Attendant receives cylinder, places on weighing scale
3. Empty weight recorded (or cylinder is visually checked for tare weight stamp)
4. System calculates: Fill Weight = Target Weight - Empty Weight
5. Attendant connects cylinder to filling manifold
6. LPG is dispensed until target weight is reached (auto-shutoff on electronic scales)
7. Filled cylinder is weighed again for verification
8. Customer shown the weight / receipt printed
9. Payment collected
10. Receipt issued showing: empty weight, fill weight, price, date/time
```

### New Cylinder Purchase Workflow

```
1. Customer selects cylinder size (3kg, 5kg, 6kg, 12.5kg, 25kg, 50kg)
2. System records cylinder cost + initial gas fill cost
3. Cylinder is filled and weighed
4. Customer pays for cylinder (deposit or purchase) + gas
5. Cylinder details registered (serial number, size, tare weight)
6. Receipt issued with cylinder ID for future tracking
```

### Cylinder Exchange / Swap Workflow (for delivery)

```
1. Customer orders refill (phone, app, or WhatsApp)
2. Dispatch rider picks up pre-filled cylinder from station
3. Delivers to customer location
4. Collects empty cylinder from customer
5. Customer pays for gas refill only (exchange model)
6. Empty cylinder returned to station for refilling
```

### Additional Services Commonly Offered
- Gas cooker sales and repair
- Cylinder accessories (hoses, regulators, clips)
- Cylinder re-testing and re-certification
- Gas installation services

### ERP Implications
- **Transaction types:** Refill, New Cylinder Purchase, Cylinder Exchange, Accessory Sales, Repair Services
- **Weighing integration:** System should interface with electronic scales or manually record weights
- **Receipt generation:** Must show tare weight, fill weight, unit price, total
- **Cylinder registry:** Track individual cylinders by ID/serial number for exchange model
- **Service tickets:** For cooker repair and maintenance services

---

## 3. Inventory Management

### Bulk LPG Storage Tracking

**Measurement Units:**
- **Kilograms (kg)** — primary unit for gas quantity
- **Liters** — LPG density is ~0.54 kg/liter, so 1 kg ≈ 1.85 liters
- **Metric Tons (MT)** — for wholesale purchases and large storage (1 MT = 1,000 kg)

**Tank Level Monitoring:**
- **Wireless tank gauges** — remote sensors on storage tanks track pressure and volume continuously
- **Level indicators** — mechanical or electronic gauges on each tank
- **Vendor-Managed Inventory (VMI)** — automated restocking triggers when tank level drops below threshold
- **Manual dip readings** — traditional method using gauge glasses or dip tapes

**Stock Reconciliation Formula:**
```
Expected Stock = Opening Stock + Deliveries Received - Gas Sold
Variance = Expected Stock - Actual Physical Stock
```
- Unexplained deficits indicate potential theft, measurement errors, or leaks
- Industry best practice: variance alerts flag stations exceeding threshold (e.g., >0.5% loss)

### Cylinder Inventory Tracking

**What to Track:**
- Total cylinders by size at each branch
- Cylinder status: In Stock / Filled / Empty / Out for Delivery / With Customer / Damaged / Due for Re-test
- Cylinder serial numbers for exchange model
- Cylinder age and re-certification dates (regulatory requirement)

**Sales Volume Tracking:**
- Daily/weekly/monthly gas sold per branch (in kg)
- Revenue per transaction, per branch, per cylinder size
- Number of refills vs. new cylinder sales vs. exchanges
- Average fill weight per transaction

### Multi-Branch Consolidation
- Centralized dashboard showing inventory across all branches
- Inter-branch transfer management (gas and cylinders)
- Unified pricing with branch-specific overrides
- Consolidated purchasing (wholesale depot orders)

### ERP Implications
- **Inventory module:** Real-time stock levels for bulk gas (by tank) and cylinders (by size/status)
- **Goods received notes (GRN):** Record wholesale gas deliveries with weight verification
- **Variance reporting:** Automated detection of stock discrepancies
- **Tank level dashboard:** Visual representation of tank fill levels
- **Reorder alerts:** When bulk stock or cylinder inventory drops below threshold
- **Inter-branch transfers:** Track movement of gas and cylinders between locations
- **Audit trail:** Every inventory change logged with user, timestamp, and reason

---

## 4. Home Delivery Logistics

### Market Context
- Home delivery is a **rapidly growing segment** in Nigerian cities (Lagos, Abuja, Port Harcourt, Kano, Ibadan)
- Driven by urbanization, convenience demand, and smartphone penetration
- Multiple startups have entered the space (Refill.NG, NaijaGasOnline, Smart Energies, HydroGas)
- Traditional stations are adding delivery to compete

### Delivery Models

**Model 1: Station-Based Delivery**
- Gas station employs its own dispatch riders
- Riders use **motorcycles** (most common) or **tricycles (keke)** for last-mile
- Delivery radius typically 5–15 km from station
- Customer orders via phone call, WhatsApp, or mobile app
- Rider carries pre-filled cylinders of popular sizes (5kg, 12.5kg)
- Exchange model: rider delivers full cylinder, collects empty

**Model 2: Platform/Aggregator Model**
- Third-party app connects customers with nearest station
- Platform handles order routing, payment, and tracking
- Station fulfills; platform manages logistics or station uses own riders
- Revenue split between platform and station

**Model 3: Hub-and-Spoke**
- Central warehouse/filling hub supplies satellite locations
- Satellites serve as pickup/delivery points
- Reduces last-mile distance for customers

### Delivery Workflow

```
1. Customer places order (app/phone/WhatsApp)
   → Specifies: cylinder size, quantity, delivery address, preferred time
2. Order received and confirmed by station
   → System assigns to available rider
   → Customer receives estimated delivery time
3. Rider picks up pre-filled cylinder(s) from station
   → System records cylinder IDs going out
4. Rider navigates to customer location
   → GPS tracking for route optimization and customer visibility
5. At customer location:
   → Deliver full cylinder, collect empty
   → Customer verifies weight on portable scale (trust building)
   → Customer confirms delivery (app/PIN/signature)
6. Payment collected:
   → Pre-paid (online) → receipt generated automatically
   → Cash on delivery → rider remits to station at end of shift
   → POS on delivery → rider has mobile POS terminal
7. Rider returns to station
   → Empty cylinders logged back into inventory
   → Cash/POS reconciled against deliveries made
```

### Dispatch Rider Considerations
- **Vehicle:** Motorcycle (125cc–200cc) with rear carrier/rack for cylinders
- **Safety:** Riders must be trained in LPG handling; cylinders secured upright
- **Capacity:** Typically 2–4 cylinders per trip (depending on size)
- **Route optimization:** Critical for fuel cost management — apps calculate most economical paths
- **Tracking:** GPS on riders for real-time location, delivery proof, and security
- **Electronic seals:** Digital locks on cargo to prevent diversion/theft during transit

### Delivery Pricing
- Delivery fee: ₦500 – ₦2,000 depending on distance and cylinder size
- Some stations offer free delivery above minimum order (e.g., 2+ cylinders)
- Subscription models emerging (regular scheduled refills)

### ERP Implications
- **Order management:** Multi-channel order intake (app, phone, WhatsApp, walk-in)
- **Dispatch management:** Rider assignment, route planning, delivery scheduling
- **Real-time tracking:** GPS integration for rider location and delivery status
- **Delivery proof:** Digital confirmation (customer PIN, photo, signature)
- **Cylinder tracking in transit:** Know which cylinders are out for delivery
- **Rider settlement:** Track cash collected, POS transactions, remittances
- **Delivery analytics:** Average delivery time, success rate, customer ratings
- **Zone-based pricing:** Configurable delivery fees by distance/area

---

## 5. Payment Methods

### Common Payment Methods in Nigeria for LPG Businesses

| Method | Prevalence | Notes |
|---|---|---|
| **Cash** | Very High | Still dominant, especially for walk-in customers and small transactions. Creates reconciliation challenges. |
| **Bank Transfer** | High | Customers transfer to business account; show teller/receipt. Common for larger orders and B2B. |
| **POS (Point of Sale)** | High | Moniepoint processed ₦412 trillion in 2025. Terminal-based card payments. Essential for stations. |
| **Paystack** | Medium-High | Online payment gateway — card payments, bank transfers, USSD. Popular for e-commerce/app payments. |
| **Flutterwave** | Medium-High | Similar to Paystack — online payments, mobile money, card processing. |
| **USSD** | Medium | Bank USSD codes for transfers (e.g., *737#, *901#). Important for customers without smartphones. |
| **Mobile Money / Wallets** | Medium | OPay, PalmPay, Kuda — growing rapidly among younger demographics. |
| **Cheque** | Low | Mostly B2B / corporate accounts only. |

### Payment Integration Considerations
- **Paystack:** Well-documented API, supports cards/bank/USSD, settles to Nigerian bank accounts. Good for web/mobile app integration.
- **Flutterwave:** Broader African coverage, supports mobile money across countries. Good if expanding beyond Nigeria.
- **Moniepoint / POS terminals:** Physical terminals for in-person card payments. Should integrate with sales recording.
- **Bank API integration:** For automated transfer verification (customer sends transfer → system auto-confirms).

### Multi-Branch Payment Handling
- Each branch may have its own bank account or a centralized account with branch tagging
- POS terminals assigned per branch with individual settlement tracking
- Cash collected per branch must be reconciled daily (shift-based)
- Online payments (Paystack/Flutterwave) can route to central account with branch attribution

### ERP Implications
- **Multi-payment support:** Cash, transfer, POS, online (Paystack/Flutterwave), mobile wallet
- **Payment reconciliation:** Match payments received against invoices/orders automatically
- **Shift-based cash reconciliation:** Track cash collected per attendant per shift
- **Transfer verification:** Auto-confirm bank transfers via API or manual upload
- **POS integration:** Record POS transactions and reconcile with terminal settlement reports
- **Split payments:** Handle partial cash + partial transfer scenarios
- **Revenue reporting:** By payment method, by branch, by period

---

## 6. Regulatory Requirements (NMDPRA / DPR)

### Regulatory Authority
- **NMDPRA** (Nigerian Midstream and Downstream Petroleum Regulatory Authority) — established under the **Petroleum Industry Act (PIA)**
- Replaced the former **DPR** (Department of Petroleum Resources)
- Regulates all LPG handling: bulk terminals, refilling centers, skid setups

### Required Permits and Licenses (Sequential)

1. **Site Suitability Approval**
   - Submit proposed location for evaluation
   - Assessed for: residential proximity, environmental vulnerabilities, access roads
   - Must meet setback requirements from homes, schools, public buildings

2. **Engineering Design Approval**
   - Submit detailed schematics showing:
     - Vessel/tank positioning
     - Piping networks and specifications
     - Electrical frameworks
   - Must comply with recognized technical codes (e.g., NFPA 58, Nigerian standards)

3. **Construction Permit**
   - Issued after design approval
   - Must use qualified/registered contractors
   - All pressure vessels and equipment must be certified

4. **License to Operate**
   - Final operational authorization
   - Requires passing pre-operation inspection
   - Must demonstrate all safety systems are functional

5. **Periodic Renewals**
   - All licenses require routine renewal
   - Annual inspections are standard

### Application Process
- **ELPS Web Portal:** All applications submitted online through NMDPRA's Electronic Licensing and Permitting System
- **Account setup:** Create account, verify email
- **Profiling:** Enter company name, business type, tax IDs
- **Document upload:** PDF or TIFF format, each file under 4MB
- **Payment:** Via Remita (Central Bank gateway) — card or branch reference payments
- **Legacy permits:** Existing manual permits must be uploaded to generate new tracking numbers

### Safety and Infrastructure Requirements
- **Fire defense systems:** Hydrants, fire extinguishers, gas leak detectors
- **Emergency shutdown mechanisms**
- **Occupational health and safety frameworks**
- **Hazard mitigation plans**
- **Emergency response plans**
- **Security:** Perimeter fencing, CCTV (recommended), controlled access

### Documentation Required
- Corporate registration documents (CAC)
- Tax identification
- Updated engineering blueprints
- Equipment certification documents
- Emergency action plans
- Staff training records
- Insurance documentation

### Cylinder Regulations
- Cylinders must meet **SON** (Standards Organisation of Nigeria) specifications
- Periodic re-testing required (typically every 5 years)
- Must display: manufacturer, capacity, tare weight, test date, serial number
- Expired/damaged cylinders must be removed from circulation

### ERP Implications
- **Compliance document management:** Store and track all permits, licenses, certifications
- **Renewal alerts:** Automated reminders before permit/license expiry
- **Cylinder lifecycle tracking:** Manufacture date, test dates, re-certification due dates, decommissioning
- **Safety inspection logs:** Record inspection results, corrective actions
- **Staff certification tracking:** Training records for LPG handling staff
- **Audit readiness:** Quick retrieval of all compliance documents

---

## 7. Common Pain Points for Multi-Branch Gas Stations

### Theft and Fraud

| Challenge | Description | Impact |
|---|---|---|
| **Attendant fraud** | Staff under-fill cylinders but charge full amount; pocket cash difference | Direct revenue loss |
| **Pump dipping** | Manual manipulation of meter readings or scale readings | Inventory discrepancy |
| **Cash skimming** | Attendants collect cash but don't record all transactions | Revenue leakage |
| **Gas diversion** | Staff siphon gas from bulk storage for personal sale | Inventory loss + safety risk |
| **Delivery theft** | Rider diverts gas or delivers less than paid for | Customer complaints + revenue loss |
| **Measurement fraud** | Deliberately inaccurate scales to short-change customers | Regulatory risk + reputation damage |

**Documented case:** One outlier station was caught stealing ₦380,000 monthly through measurement manipulation, detected only through cross-branch variance analysis.

### Inventory Discrepancies
- **Unexplained stock losses:** Gas disappears due to theft, leaks, evaporation, or measurement errors
- **Temperature effects:** LPG volume changes with temperature, causing apparent (not real) discrepancies
- **Scale calibration drift:** Inaccurate weighing scales lead to systematic over/under-filling
- **Poor record-keeping:** Manual records lead to data entry errors and missing transactions
- **Inter-branch transfer losses:** Gas lost during transport between branches

### Staff Accountability Issues
- **Shift handover gaps:** Disputes over what was in stock at shift change
- **Multiple operators per station:** Hard to attribute discrepancies to specific individuals
- **Cash handling:** No clear trail of who collected what
- **Unauthorized discounts:** Staff giving friends/family reduced prices
- **Ghost transactions:** Fake sales recorded to cover theft

### Multi-Branch Specific Challenges
- **Inconsistent pricing:** Different branches charging different prices without authorization
- **Delayed price updates:** When central pricing changes, some branches lag in updating — compliance risk
- **Inventory visibility:** No real-time view of stock across branches
- **Consolidated reporting:** Manual compilation of branch reports is slow and error-prone
- **Standard operating procedures:** Ensuring all branches follow the same processes
- **Staff rotation/transfer:** Knowledge loss when experienced staff move between branches

### Operational Challenges
- **Bulk supply variability:** Depot prices fluctuate; managing margins across branches
- **Cylinder management:** Tracking cylinders across branches and with customers (exchange model)
- **Equipment maintenance:** Filling scales, compressors, tanks need regular servicing
- **Regulatory compliance:** Keeping all branches compliant with NMDPRA requirements
- **Seasonal demand:** Ramadan, December holidays see demand spikes; need to plan inventory

### Customer-Facing Issues
- **Underfilling complaints:** Customers who don't trust the station's scales
- **Delivery delays:** Poor logistics leading to customer dissatisfaction
- **Price sensitivity:** Customers comparing prices across stations
- **Cylinder exchange disputes:** Disagreement over cylinder condition/ownership

### ERP Implications — Priority Features to Address Pain Points
1. **Real-time inventory dashboard** — see stock levels across all branches instantly
2. **Automated variance detection** — flag branches with unusual stock losses
3. **Shift reconciliation reports** — log cash collected, meter readings, gas sold per attendant per shift
4. **User-level audit trails** — every transaction tied to specific staff member
5. **Scale integration** — direct electronic scale data capture (no manual entry = no manipulation)
6. **GPS tracking** — for delivery riders to prevent diversion
7. **Centralized pricing engine** — push price updates to all branches simultaneously
8. **Cylinder tracking** — know where every cylinder is (which branch, with which customer, in transit)
9. **Automated reporting** — daily/weekly/monthly reports without manual compilation
10. **Alert system** — low stock, high variance, overdue permits, expiring certifications

---

## 8. Summary: Key ERP Module Requirements

Based on this research, the Malique Oil and Gas ERP platform should include:

| Module | Core Functions |
|---|---|
| **Point of Sale (POS)** | Walk-in refills, new cylinder sales, exchanges, accessory sales, receipt printing, multi-payment support |
| **Inventory Management** | Bulk gas tracking (tank levels), cylinder inventory by size/status, variance detection, reorder alerts |
| **Multi-Branch Management** | Centralized dashboard, inter-branch transfers, unified pricing, consolidated reporting |
| **Delivery Management** | Order intake (multi-channel), dispatch assignment, route optimization, GPS tracking, delivery proof |
| **Payment & Accounting** | Cash/bank transfer/POS/online payment handling, shift reconciliation, Paystack/Flutterwave integration |
| **Cylinder Lifecycle** | Registration, tracking, re-certification scheduling, exchange management, decommissioning |
| **Compliance** | NMDPRA permit tracking, renewal alerts, safety inspection logs, staff certification records |
| **Staff Management** | User-level access control, shift management, performance tracking, audit trails |
| **Reporting & Analytics** | Sales reports, inventory reports, variance analysis, delivery analytics, revenue by branch/payment method |
| **Customer Management** | Customer database, order history, loyalty/subscription programs, delivery address management |

---

## Sources

- [Complete Guide to Gas Cylinder Ratings in Nigeria — NaijaLPG](https://www.naijalpg.com.ng/2025/08/complete-guide-to-gas-cylinder-ratings.html)
- [NBS LPG Price Watch — Nigerian Bureau of Statistics](https://microdata.nigerianstat.gov.ng/index.php/catalog/160)
- [NBS Nigeria — 12.5kg refill pricing data (June 2025)](https://x.com/NBS_Nigeria/status/1952650714880049377)
- [LPG Depot Prices — LPG In Nigeria](https://lpginnigeria.com/chart)
- [How to Apply for an LPG Plant Permit with NMDPRA](https://lpginnigeria.com/details/how-to-apply-for-an-lpg-plant-permit-with-nmdpra-dpr)
- [NMDPRA Compliance Requirements for LPG — Donakosy Technologies](https://donakosytechnologies.com/nmdpra-compliance-requirements-for-lpg/)
- [NMDPRA Official Website](https://www.nmdpra.gov.ng/)
- [Challenges and Opportunities in Nigeria's LPG Distribution — LPG In Nigeria](https://lpginnigeria.com/details/challenges-and-opportunities-in-nigerias-lpg-distribution-industry)
- [Cooking Gas Price Data — Legit.ng / NBS Analysis](https://www.legit.ng/business-economy/economy/1675965-price-cooking-crashes-report-list-10-cheapest-states-refill-5kg-125kg/)
- [Why Cooking Gas Prices Are Increasing — Dataphyte](https://dataphyte.com/issue/pocket-science/2025/06/icymi-why-the-price-of-cooking-gas-is-increasing-in-nigeria)
- [How Technology is Revolutionizing Nigerian LPG Delivery — LinkedIn](https://www.linkedin.com/pulse/fueling-efficiency-how-technology-revolutionizing-nigerian-sulyman-mfgkf)
- [Multi-Outlet Fuel Management Software Nigeria — Raspib Tech](https://www.raspibtech.com/blog/petrol-station-network-multi-outlet-fuel-management-software-nigeria)
- [Preventing Employee Theft in Gas Stations — MOST Edge](https://www.mostedge.com/blog/preventing-employee-theft-in-gas-stations-tips-and-solutions)
- [Nigerian Business Owners Face Staff Theft Challenges — LinkedIn](https://www.linkedin.com/posts/akinade-segun_inventory-accountability-business-activity-7407372285214625792-hR4L)
- [Gas Station Financial Management to Prevent Fraud — ResearchGate](https://www.researchgate.net/publication/379174269_Analysis_of_Gas_Station_Financial_Management_to_Prevent_Fraud_and_Anticipate_the_Impact_of_Revenue_Fluctuations)
- [Refill.NG — Cooking Gas Delivery](https://refillnow.ng/)
- [NaijaGasOnline — Gas Delivery App](https://play.google.com/store/apps/details?id=com.naijagasonline.app)
- [Top Payment Platforms in Nigeria 2025 — Klak](https://www.useklak.com/blog/10-top-payment-platforms-nigeria-2025)
- [Top Payment Gateways in Nigeria — Techpoint Africa](https://techpoint.africa/insight/payment-gateways-nigeria/)
- [Paystack — Payment Platform](https://paystack.com/)
- [Flutterwave — Payment Platform](https://flutterwave.com/)
- [LPG Equipment Suppliers Nigeria — Turraco](https://www.turraco.com/lpg-gas-machinery-components.html)
- [LPG Business Plan — Scribd](https://www.scribd.com/document/486644149/Business-Plan-2)
- [Guide for LPG Station — Scribd](https://www.scribd.com/document/1024522671/Guide-for-Lpg-Station)
- [Cooking Gas Price Increases — Daily Post](https://dailypost.ng/2025/07/02/cooking-gas-price-increases-in-nigeria/)
