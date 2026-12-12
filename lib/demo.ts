// The synthetic demo project: a fictional agency building a patient portal
// for a fictional dental group. Everything here is invented. The request log
// is written to contain the usual kinds of scope creep: excluded channels
// (SMS, native apps), "small" extensions of agreed features, extra design
// rounds and work that slipped in without a change request.

import type { Clause, Project, ScopeRequest } from "./types";

const clauses: Clause[] = [
  // ---- 2. Deliverables ----
  {
    id: "2.1", kind: "deliverable", title: "Patient accounts",
    text: "Patients can sign up with email, log in, reset a forgotten password and edit their contact details.",
    keywords: ["sign up", "signup", "log in", "login", "password", "profile", "account", "contact details"],
    beyond: ["family", "children", "dependants", "dependents", "social login", "google login"],
  },
  {
    id: "2.2", kind: "deliverable", title: "Online booking",
    text: "Patients can see free slots and book, reschedule or cancel appointments at the group's three clinic locations. Each booking sends an email confirmation.",
    keywords: ["book", "booking", "appointment", "reschedule", "cancel", "slot", "location", "calendar"],
    beyond: ["waitlist", "wait list", "recurring", "family", "children", "group booking"],
    breaks: ["fourth", "new location", "new clinic"],
  },
  {
    id: "2.3", kind: "deliverable", title: "Email reminders",
    text: "An email reminder goes out before each appointment. The lead time is configurable.",
    keywords: ["reminder", "remind"],
  },
  {
    id: "2.4", kind: "deliverable", title: "Treatment history",
    text: "Patients can view, read-only, their past treatments and invoices as recorded in the practice management system (PMS).",
    keywords: ["treatment", "history", "invoice", "records", "visits"],
    beyond: ["upload", "edit", "x-ray", "xray", "scan"],
  },
  {
    id: "2.5", kind: "deliverable", title: "Card payments",
    text: "Patients can pay open invoices by card through Stripe Checkout and receive an emailed receipt.",
    keywords: ["pay", "payment", "stripe", "card", "receipt", "checkout"],
    beyond: ["apple pay", "google pay", "installment", "instalment", "paypal", "subscription"],
  },
  {
    id: "2.6", kind: "deliverable", title: "Secure messages",
    text: "Patients and front-desk staff can exchange text messages inside the portal, one conversation per patient.",
    keywords: ["message", "messages", "messaging", "inbox", "front desk", "conversation"],
    beyond: ["attachment", "attach", "photo", "upload", "bulk", "broadcast", "all patients"],
  },
  {
    id: "2.7", kind: "deliverable", title: "Staff admin",
    text: "Staff can manage opening hours, time off and slot templates per location, and see the list of upcoming bookings.",
    keywords: ["admin", "staff", "practice manager", "opening hours", "holiday", "holidays", "time off", "block", "upcoming bookings"],
    beyond: ["report", "reports", "export", "analytics dashboard", "no-show"],
  },
  {
    id: "2.8", kind: "deliverable", title: "PMS integration",
    text: "One-way sync of appointments from the portal into the clinic's practice management system through its REST API.",
    keywords: ["pms", "sync", "practice management", "integration"],
    breaks: ["two-way", "two way", "back from", "from the pms", "bidirectional", "both ways"],
  },
  {
    id: "2.9", kind: "deliverable", title: "Responsive web",
    text: "The portal works in current desktop and mobile browsers (last two versions of Chrome, Safari, Edge and Firefox).",
    keywords: ["layout", "mobile browser", "small screen", "small phones", "responsive", "safari", "chrome", "breaks on"],
  },
  {
    id: "2.10", kind: "deliverable", title: "Accessibility",
    text: "Patient-facing pages meet WCAG 2.1 AA.",
    keywords: ["accessibility", "wcag", "screen reader", "contrast", "keyboard"],
  },
  {
    id: "2.11", kind: "deliverable", title: "Usage analytics",
    text: "Google Analytics 4 with page views and a booking funnel (start, slot chosen, confirmed).",
    keywords: ["analytics", "ga4", "google analytics", "funnel", "tracking"],
  },
  // ---- 3. Limits ----
  {
    id: "3.1", kind: "limit", title: "Design revisions", extraHours: 16,
    text: "Visual design includes up to two rounds of revisions per page template.",
    keywords: ["design", "redesign", "revision", "round", "homepage look"],
    breaks: ["third round", "another round", "one more round", "round 3"],
  },
  // ---- 4. Out of scope ----
  {
    id: "4.1", kind: "exclusion", title: "Native mobile apps", extraHours: 320,
    text: "Native iOS and Android apps and app store publishing.",
    keywords: ["native app", "iphone app", "ios app", "android app", "app store", "play store", "mobile app"],
  },
  {
    id: "4.2", kind: "exclusion", title: "SMS and push", extraHours: 28,
    text: "SMS, WhatsApp and push notifications.",
    keywords: ["sms", "text message", "whatsapp", "push notification", "push notifications"],
  },
  {
    id: "4.3", kind: "exclusion", title: "Localisation", extraHours: 90,
    text: "Languages other than English.",
    keywords: ["spanish", "translation", "translate", "language", "languages", "localisation", "localization", "bilingual"],
  },
  {
    id: "4.4", kind: "exclusion", title: "Insurance", extraHours: 64,
    text: "Insurance eligibility checks and claims.",
    keywords: ["insurance", "eligibility", "claim", "claims", "insurer"],
  },
  {
    id: "4.5", kind: "exclusion", title: "Data migration", extraHours: 40,
    text: "Migrating accounts or data from the previous patient portal.",
    keywords: ["migrate", "migration", "old portal", "import accounts", "existing accounts", "previous portal"],
  },
  {
    id: "4.6", kind: "exclusion", title: "Content and marketing", extraHours: 24,
    text: "Copywriting, blog content, photography and SEO work.",
    keywords: ["blog", "copywriting", "articles", "seo", "photography", "marketing"],
  },
  {
    id: "4.7", kind: "exclusion", title: "Telehealth", extraHours: 120,
    text: "Video or audio consultations.",
    keywords: ["video consultation", "video consultations", "video call", "telehealth", "teledentistry"],
  },
];

const OWNER = "Dr. Lena Ortiz (owner)";
const MANAGER = "Mark Chen (practice manager)";
const DESK = "Priya Nair (front desk lead)";
const MARKETING = "Sam Okafor (marketing)";

// [week, weekday offset, title, body, from, channel, status, hand label]
type Row = [number, number, string, string, string, ScopeRequest["channel"], ScopeRequest["status"], ScopeRequest["expected"]];

const rows: Row[] = [
  // week 1
  [1, 1, "Password reset by email", "Patients forget passwords all the time. Please make sure they can reset it themselves by email.", DESK, "Meeting", "Done", "in"],
  [1, 1, "Show all three locations in booking", "Booking should let patients pick any of our three locations and see the free slots there.", MANAGER, "Email", "Done", "in"],
  [1, 2, "Clinic address in the confirmation email", "The booking confirmation email should include the clinic address and a map link.", MANAGER, "Email", "Done", "in"],
  [1, 3, "Use our brand colours in the header", "Please use our teal and navy in the portal header and buttons instead of the default blue.", MARKETING, "Meeting", "Done", "in"],
  [1, 4, "Phone number field in the profile", "Add a mobile phone number field to the patient profile so the front desk can call if needed.", DESK, "Slack", "Done", "in"],
  // week 2
  [2, 0, "Appointment reminders by SMS too", "Half our patients never read email. Can reminders also go out as an SMS the day before?", OWNER, "Call", "In progress", "out"],
  [2, 1, "Reminder 48 hours ahead instead of 24", "We would like the reminder to go out two days before the appointment, not one.", DESK, "Slack", "Done", "in"],
  [2, 2, "Larger logo on the login page", "The logo on the login page looks small on desktop. Can we make it bigger?", MARKETING, "Slack", "Done", "in"],
  [2, 3, "Show dentist name in treatment history", "In the treatment history, show which dentist did each treatment and the date.", MANAGER, "Email", "Done", "in"],
  [2, 4, "Ask for confirmation before cancelling", "When a patient taps cancel on an appointment, ask them to confirm first. Two people cancelled by accident this week.", DESK, "Slack", "Done", "in"],
  // week 3
  [3, 0, "Spanish version of the portal", "About a third of our patients prefer Spanish. We need the whole portal in Spanish as well.", OWNER, "Meeting", "New", "out"],
  [3, 1, "Invoices sorted newest first", "The invoice list in the patient area should show the newest invoice first.", MANAGER, "Email", "Done", "in"],
  [3, 2, "20-minute slots for hygiene visits", "Hygiene visits are 20 minutes, not 30. Staff need a slot template for that at each location.", MANAGER, "Call", "Done", "in"],
  [3, 3, "Clinic name in reminder subject lines", "Reminder emails should have the clinic name in the subject so patients know which location it is.", DESK, "Email", "Done", "in"],
  [3, 4, "Relax the password rules", "Patients complain the password rules are too strict. Eight characters is enough for us.", DESK, "Slack", "Done", "in"],
  // week 4
  [4, 0, "Patients attach photos to messages", "Patients want to attach a photo of the problem tooth when they message the front desk.", DESK, "Slack", "In progress", "unclear"],
  [4, 1, "Unread badge on messages", "Show a badge with the number of unread messages in the portal menu.", DESK, "Slack", "Done", "in"],
  [4, 2, "Apple Pay at checkout", "Can patients pay invoices with Apple Pay? Most of them are on iPhones.", OWNER, "Email", "Done", "unclear"],
  [4, 3, "Check insurance eligibility before booking", "Before a patient books, check with their insurer whether the treatment is covered.", MANAGER, "Meeting", "New", "out"],
  [4, 4, "Booking page is slow on mobile data", "On 4G the booking page takes about eight seconds to show the free slots. Can you look at it?", MANAGER, "Email", "Done", "in"],
  // week 5
  [5, 0, "Fourth location opening in January", "We open a fourth clinic in January. It needs to be bookable from day one.", OWNER, "Call", "New", "out"],
  [5, 1, "Block staff holidays in admin", "Staff need to block their holidays and time off in the admin so nobody books them.", MANAGER, "Slack", "Done", "in"],
  [5, 1, "Filter upcoming bookings by location", "In the staff admin, let us filter the list of upcoming bookings by location.", DESK, "Slack", "Done", "in"],
  [5, 2, "Amex cards are declined at checkout", "A patient with an Amex card could not pay an invoice. Visa and Mastercard work.", MANAGER, "Email", "Done", "in"],
  [5, 3, "Invoice number on the receipt", "The emailed receipt should show the invoice number so our bookkeeper can match it.", MANAGER, "Email", "Done", "in"],
  [5, 4, "Help text for the email field on sign-up", "Patients type their name into the email field. Add a short hint under it.", DESK, "Slack", "Done", "in"],
  // week 6
  [6, 0, "Sync cancellations back from the PMS", "When we cancel in the PMS, it should also disappear from the portal, so the sync must go both ways.", MANAGER, "Email", "New", "out"],
  [6, 1, "Third round of homepage design changes", "We showed the homepage to the board and they want another round of changes to the look.", MARKETING, "Meeting", "Done", "out"],
  [6, 2, "Highlight today in the booking calendar", "Highlight today's date in the booking calendar so patients do not miss it.", DESK, "Slack", "Done", "in"],
  [6, 3, "Contrast fixes after accessibility audit", "Our audit found low contrast on buttons and missing labels for screen readers. Please fix.", MANAGER, "Email", "Done", "in"],
  [6, 4, "Cookie consent banner for analytics", "Our lawyer wants a cookie consent banner before Google Analytics starts tracking visitors.", MARKETING, "Email", "In progress", "unclear"],
  // week 7
  [7, 0, "Family accounts", "Parents should book for their children from one account instead of creating one per child.", DESK, "Call", "In progress", "unclear"],
  [7, 1, "Friendlier wording in the reminder email", "Please soften the wording of the reminder email. Our patients find it too formal.", DESK, "Slack", "Done", "in"],
  [7, 2, "Blog articles on dental hygiene", "Could your team write four blog articles a month for SEO?", MARKETING, "Email", "Declined", "out"],
  [7, 3, "Half-day time off in the admin", "Staff sometimes take only the morning off. Let them block half a day.", MANAGER, "Slack", "Done", "in"],
  [7, 4, "Import 4,000 accounts from the old portal", "We want all existing accounts from the previous portal moved over so nobody has to sign up again.", MANAGER, "Call", "In progress", "out"],
  [7, 4, "Next appointment on the home screen", "After login, show the patient's next appointment at the top of the home screen.", DESK, "Slack", "Done", "in"],
  // week 8
  [8, 0, "Waitlist for earlier slots", "If a slot frees up, notify patients on a waitlist so they can grab the earlier time.", DESK, "Slack", "New", "unclear"],
  [8, 1, "PDF receipts after card payment", "After paying by card, the patient should get the receipt by email as a PDF.", MANAGER, "Email", "Done", "in"],
  [8, 2, "Booking funnel in Google Analytics", "Make sure we can see in Google Analytics where people drop out of booking.", MARKETING, "Email", "Done", "in"],
  [8, 3, "Keep the same dentist when rescheduling", "When a patient reschedules, the same dentist should be preselected.", DESK, "Slack", "Done", "in"],
  [8, 4, "Typo in the treatment history title", "The treatment history page title says 'Treatements'. Please fix.", MANAGER, "Slack", "Done", "in"],
  // week 9
  [9, 0, "Monthly no-show report", "The practice manager needs a monthly report of no-shows per location, exportable to Excel.", MANAGER, "Meeting", "New", "unclear"],
  [9, 1, "Message all patients about a closure", "Front desk needs to message all patients at once when a clinic closes for the day.", DESK, "Slack", "New", "unclear"],
  [9, 1, "Booking page breaks on small phones", "On small Android phones the booking page layout breaks and the confirm button is hidden.", DESK, "Slack", "Done", "in"],
  [9, 2, "Screen reader skips booking errors", "A patient using a screen reader says the form errors on the booking page are not announced.", MANAGER, "Email", "Done", "in"],
  [9, 3, "Open next month's slots from a template", "Staff want to open all slots for next month from a slot template in one go.", MANAGER, "Slack", "In progress", "in"],
  [9, 3, "Patient asks to delete their account", "A patient wrote that they want their account and data deleted. Can they do it themselves?", DESK, "Email", "New", "unclear"],
  [9, 4, "Receipts land in spam", "Several patients say the emailed receipts end up in their spam folder.", MANAGER, "Email", "Done", "in"],
];

const START = "2026-09-07"; // Monday of week 1

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function demoProject(): Project {
  return {
    source: "synthetic",
    name: "Patient portal",
    client: "Harborview Dental Group",
    vendor: "Lantern Digital",
    start: START,
    end: "2026-11-27",
    asOf: "2026-11-06", // a snapshot at the end of week 9 of 12
    rate: 110,
    budgetHours: 1080, // 12 weeks x 18 team hours per working day
    dailyCapacity: 18,
    clauses,
    requests: rows.map(([week, day, title, body, from, channel, status, expected], i) => ({
      id: `REQ-${String(i + 1).padStart(3, "0")}`,
      title, body, from, channel, status, expected,
      date: addDays(START, (week - 1) * 7 + day),
    })),
  };
}
