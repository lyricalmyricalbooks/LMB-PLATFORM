// Other words people type for something in a long list, so "tape" finds Packaging Materials and "holland" the Netherlands.
// Only for finding: the list still shows and saves its own names.
const ALSO: Record<string, string> = {
  "Printing & Production": "print press ink", "Materials & Supplies": "wood fabric clay thread", "Packaging Materials": "tape boxes bubble wrap mailers", "Equipment & Tools": "computer camera machine",
  "Editorial & Proofreading": "editor", "Illustration & Photography": "photographer artist drawing", "Marketing & Advertising": "ads instagram flyers", "Shipping & Postage": "stamps post courier",
  "Warehousing": "storage", "Events & Exhibitions": "fair market table booth", "Sales Processing Fees": "stripe card square", "Rent & Utilities": "power water internet phone",
  "Office Supplies": "pens paper", "Software & Subscriptions": "apps website", "Bank Charges": "fee", "Professional Services": "designer lawyer accountant", "Travel": "train taxi gas hotel flight",
  "Meals & Entertainment": "lunch coffee dinner", "Books, Research & Reference": "course",
  "United States": "usa america", "United States of America": "us", "United Kingdom": "britain england scotland wales", "Netherlands": "holland", "Czechia": "czech republic", "South Korea": "korea", "United Arab Emirates": "dubai", "Türkiye": "turkey",
};
export const alsoCalled = (label: string): string => ALSO[label] || ALSO[label.split(" &")[0]] || "";
