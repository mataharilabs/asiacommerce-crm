import next from 'eslint-config-next';

/** Next.js 16 ships eslint-config-next as a flat-config array. */
const eslintConfig = [
  ...next,
  {
    ignores: ['.next/**', 'node_modules/**', 'drizzle/**', 'next-env.d.ts'],
  },
];

export default eslintConfig;
