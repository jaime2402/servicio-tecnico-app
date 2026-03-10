import prisma from '../lib/prisma';

export default async function Home() {
  // Aquí hacemos la magia: le pedimos a Prisma que traiga todos los talleres
  // Nota: Al escribir "prisma.", VS Code te sugerirá el nombre exacto de la tabla. 
  // Prisma suele convertir los nombres en mayúsculas a camelCase (ej. tALLERES).
  const talleres = await prisma.talleres.findMany();

  return (
    <main className="p-10 font-sans">
      <h1 className="text-3xl font-bold mb-6 text-blue-600">
        Panel de Control - Servicio Técnico
      </h1>

      <div className="bg-gray-100 p-6 rounded-lg shadow-md border border-gray-200">
        <h2 className="text-xl font-semibold mb-4 text-gray-800">
          Estado de la Base de Datos: Conectada 🟢
        </h2>
        
        <h3 className="text-lg font-medium mb-2">Talleres Registrados:</h3>
        
        {talleres.length === 0 ? (
          <p className="text-gray-600 italic">
            La conexión fue exitosa, pero la tabla está vacía. ¡Intenta insertar un dato desde tu gestor de base de datos!
          </p>
        ) : (
          <ul className="list-disc pl-5 space-y-2">
            {talleres.map((taller) => (
              <li key={taller.id_taller} className="text-gray-700">
                <strong>{taller.razon_social}</strong> - RFC: {taller.rfc}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}