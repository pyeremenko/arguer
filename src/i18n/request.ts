import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { localeCookie, pickLocale } from "./locales";

export default getRequestConfig(async () => {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const locale = pickLocale(
    cookieStore.get(localeCookie)?.value,
    headerStore.get("accept-language"),
  );
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
