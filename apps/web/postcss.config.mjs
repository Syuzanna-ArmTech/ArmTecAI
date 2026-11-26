export default {
  plugins:
    process.env.ARMTEC_OFFLINE_PREVIEW === 'true'
      ? {}
      : { '@tailwindcss/postcss': {} },
};
