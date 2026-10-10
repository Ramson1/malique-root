// Idempotent seed of the two real Rivers State branches.
// Run: node packages/database/prisma/seed-branches.mjs
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Load DATABASE_URL from the package .env if present.
try {
  const env = readFileSync(resolve(__dirname, '../.env'), 'utf8');
  for (const line of env.split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
} catch {
  /* rely on ambient env */
}

const prisma = new PrismaClient();

const branches = [
  {
    name: 'Igboh Etche',
    address: 'Plot 3, Okoche New Layout, Edegelem, Etche LGA',
    city: 'Etche, Rivers State',
    managerName: 'Branch Manager — Igboh Etche',
    phone: '+234 903 162 8721',
    email: 'igboh.etche@maliqueoilgas.com',
    status: 'active',
  },
  {
    name: 'Elelenwo',
    address: 'Off Odani Road, Elelenwo, Port-Harcourt',
    city: 'Port-Harcourt, Rivers State',
    managerName: 'Branch Manager — Elelenwo',
    phone: '+234 915 597 7415',
    email: 'elelenwo@maliqueoilgas.com',
    status: 'active',
  },
];

async function main() {
  for (const b of branches) {
    const existing = await prisma.branch.findFirst({ where: { name: b.name } });
    if (existing) {
      await prisma.branch.update({ where: { id: existing.id }, data: b });
      console.log(`updated branch: ${b.name}`);
    } else {
      await prisma.branch.create({ data: b });
      console.log(`created branch: ${b.name}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
