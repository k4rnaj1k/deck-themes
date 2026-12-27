// Which country's prices the store shows. Asked without a country the store goes by the internet address, which is wrong for an account
// from elsewhere: then Steam sells in the account's own currency while the theme shows another one.
const CHOICE = "themehub.storeCountry";
/** Countries with a Steam currency of their own (and the euro and the dollar): [country, name, currency]. */
export const STORE_COUNTRIES: [string, string, string][] = [
  ["AU", "Australia", "AUD"], ["BR", "Brazil", "BRL"], ["CA", "Canada", "CAD"], ["CL", "Chile", "CLP"], ["CN", "China", "CNY"], ["CO", "Colombia", "COP"], ["CR", "Costa Rica", "CRC"],
  ["DE", "Euro Countries", "EUR"], ["HK", "Hong Kong", "HKD"], ["IN", "India", "INR"], ["ID", "Indonesia", "IDR"], ["IL", "Israel", "ILS"], ["JP", "Japan", "JPY"], ["KZ", "Kazakhstan", "KZT"],
  ["KR", "Korea", "KRW"], ["KW", "Kuwait", "KWD"], ["MY", "Malaysia", "MYR"], ["MX", "Mexico", "MXN"], ["NZ", "New Zealand", "NZD"], ["NO", "Norway", "NOK"], ["PE", "Peru", "PEN"],
  ["PH", "Philippines", "PHP"], ["PL", "Poland", "PLN"], ["QA", "Qatar", "QAR"], ["SA", "Saudi Arabia", "SAR"], ["SG", "Singapore", "SGD"], ["ZA", "South Africa", "ZAR"], ["CH", "Switzerland", "CHF"],
  ["TW", "Taiwan", "TWD"], ["TH", "Thailand", "THB"], ["UA", "Ukraine", "UAH"], ["AE", "United Arab Emirates", "AED"], ["GB", "United Kingdom", "GBP"], ["US", "United States", "USD"], ["UY", "Uruguay", "UYU"], ["VN", "Vietnam", "VND"],
];
const EURO = "AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ");
export const currencyOf = (country: string) => (EURO.includes(country) ? "EUR" : STORE_COUNTRIES.find(([c]) => c === country)?.[2] ?? "");
// a wallet's amount as Steam writes it; signs that several currencies share are left out
const SIGNS: [RegExp, string][] = [[/₴/, "UAH"], [/zł/i, "PLN"], [/€/, "EUR"], [/£/, "GBP"], [/₸/, "KZT"], [/₹/, "INR"], [/₩/, "KRW"], [/₫/, "VND"], [/₪/, "ILS"], [/฿/, "THB"], [/R\$/, "BRL"], [/NT\$/, "TWD"], [/HK\$/, "HKD"], [/A\$/, "AUD"], [/CDN\$/, "CAD"], [/Mex\$/, "MXN"], [/CHF/, "CHF"], [/^\s*\$[\d.,\s]+(USD)?\s*$/, "USD"]];

const g = globalThis as any;
const isCountry = (v: unknown): v is string => typeof v === "string" && /^[a-z]{2}$/i.test(v);
/** "" = automatic */
export function storeCountryChoice(): string { try { const v = localStorage.getItem(CHOICE); return isCountry(v) ? v : ""; } catch { return ""; } }
export function setStoreCountryChoice(country: string) { try { if (country) localStorage.setItem(CHOICE, country); else localStorage.removeItem(CHOICE); } catch { /* stays automatic */ } }

async function addressCountry(): Promise<string> { try { const v = await g.SteamClient?.User?.GetIPCountry?.(); return isCountry(v) ? v.toUpperCase() : ""; } catch { return ""; } }
/** The country to ask for, by currency. The country the Deck is in is kept when it has that currency too. */
function countryFor(currency: string, here: string): string {
  if (!currency || currencyOf(here) === currency) return here;
  if (currency === "USD" && here && !currencyOf(here)) return here; // the dollar is also the currency of countries without one of their own
  return STORE_COUNTRIES.find(([, , c]) => c === currency)?.[0] ?? here;
}
/** The currency Steam sells in to this account: its wallet's, or the one of a price asked with Steam's own sign-in. */
async function accountCurrency(): Promise<string> {
  const wallet = String((g.App?.m_CurrentUser ?? g.App?.GetCurrentUser?.())?.strAccountBalance ?? ""), sign = SIGNS.find(([r]) => r.test(wallet));
  if (sign) return sign[1];
  const ask: typeof fetch | undefined = g.__testSignedInFetch ?? (g.location?.hostname === "steamloopback.host" ? fetch : undefined);
  if (!ask) return "";
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 4000);
  try {
    const r = await ask("https://store.steampowered.com/api/appdetails?appids=367520,413150,1145360&filters=price_overview", { credentials: "include", signal: stop.signal });
    for (const x of Object.values((await r.json()) ?? {}) as any[]) { const c = x?.data?.price_overview?.currency; if (typeof c === "string") return c; }
  } catch { /* the address decides */ } finally { clearTimeout(t); }
  return "";
}
let found: { account: string; at: number; sure: boolean; country: Promise<string> } | null = null, known = "";
/** The account's store country, "" when nothing is known. */
export function storeCountry(): Promise<string> {
  const chosen = storeCountryChoice();
  if (chosen) return Promise.resolve(chosen.toUpperCase());
  const account = String(g.App?.m_CurrentUser?.strSteamID ?? "");
  if (!found || found.account !== account || Date.now() - found.at > (found.sure ? 3_600_000 : 60_000)) {
    const f = (found = { account, at: Date.now(), sure: false as boolean, country: Promise.resolve("") });
    f.country = Promise.all([accountCurrency(), addressCountry()]).then(([currency, here]) => { f.sure = !!currency; return (known = countryFor(currency, here)); });
  }
  return found.country;
}
/** What the last look found, for the settings. */
export const knownStoreCountry = () => known;
