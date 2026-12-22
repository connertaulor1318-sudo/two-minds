import {
  COMPANY_BY_FAMILY,
  COMPANY_BY_VENDOR,
  OTHER_COMPANY,
} from './companyTable';

const companyForFamily = (text: string): string | null => {
  if (!text) return null;
  for (const [token, company] of COMPANY_BY_FAMILY) {
    if (text.startsWith(token)) return company;
  }
  return null;
};

const companyForVendor = (vendor: string): string | null => {
  if (!vendor) return null;
  return COMPANY_BY_VENDOR[vendor] ?? null;
};

/**
 * Work out which company made a model.
 * 1. Use the vendor prefix of the id (`deepseek/deepseek-chat`).
 * 2. Check the model name after the first `/` or `:` against the family table.
 * 3. Check the display name the provider gave, when it has one.
 * Anything unmatched goes under "Other".
 */
export function detectCompany(modelId: string, displayName = ''): string {
  const id = (modelId ?? '').trim().toLowerCase();
  const name = (displayName ?? '').trim();

  const slash = id.indexOf('/');
  const colon = id.indexOf(':');
  const cuts = [slash, colon].filter((index) => index > 0);
  const cut = cuts.length > 0 ? Math.min(...cuts) : -1;
  const vendor = cut >= 0 ? id.slice(0, cut) : '';
  const base = cut >= 0 ? id.slice(cut + 1) : id;

  return (
    companyForVendor(vendor) ??
    companyForFamily(base) ??
    companyForFamily(id) ??
    (() => {
      const lowerName = name.toLowerCase();
      const nameCut = lowerName.indexOf(':');
      if (nameCut > 0) {
        const nameVendor = companyForVendor(lowerName.slice(0, nameCut).trim());
        if (nameVendor) return nameVendor;
        const after = lowerName.slice(nameCut + 1).trim();
        const byAfter = companyForFamily(after);
        if (byAfter) return byAfter;
      }
      const byName = companyForFamily(lowerName);
      if (byName) return byName;
      for (const [vendorKey, company] of Object.entries(COMPANY_BY_VENDOR)) {
        if (lowerName.startsWith(vendorKey)) return company;
      }
      return OTHER_COMPANY;
    })()
  );
}
