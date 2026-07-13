/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Cache lato client del router: le navigazioni indietro/avanti tra le
    // tab riusano la pagina per 30s invece di rifare l'SSR. Le mutazioni
    // invalidano comunque via revalidatePath + router.refresh().
    staleTimes: {
      dynamic: 30,
    },
  },
};

export default nextConfig;
