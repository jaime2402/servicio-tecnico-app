import { PrismaClient } from '@prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'

const prismaClientSingleton = () => {
  // 1. Obtenemos la URL del .env
  const url = process.env.DATABASE_URL || '';
  
  // 2. Truco: Cambiamos 'mysql://' a 'mariadb://' para que el adaptador sea feliz
  const connectionString = url.replace('mysql://', 'mariadb://');
  
  // 3. Creamos el adaptador y se lo pasamos a Prisma
  const adapter = new PrismaMariaDb(connectionString);
  return new PrismaClient({ adapter });
}

declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton>;
} & typeof global;

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton()

export default prisma

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma