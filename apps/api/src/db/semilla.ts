/**
 * Datos de prueba FICTICIOS para desarrollo local. Nunca correr en producción.
 * Crea un cuerpo con dos compañías para poder probar el aislamiento entre ellas.
 *
 * Usuarios de prueba (contraseña de todos: ladder123):
 *   11.111.111-1  Directora en la 1ª (admin) y oficial en la 2ª: prueba el selector de compañía
 *   22.222.222-2  Capitán de la 1ª (oficial)
 *   33.333.333-3  Voluntaria de la 1ª (voluntario)
 *   44.444.444-4  Director de la 2ª (admin): solo ve la 2ª
 */
import bcrypt from 'bcryptjs';
import { Client } from 'pg';
import { calcularDv } from '@ladder/shared';
import { cargarConfig } from '../config';

const PASSWORD_DEV = 'ladder123';

// Generador pseudoaleatorio con semilla fija: la semilla da siempre los mismos datos.
function prng(semilla: number) {
  let a = semilla;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const azar = prng(6);
const elegir = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)];

const NOMBRES = ['Matías', 'Valentina', 'Benjamín', 'Catalina', 'Vicente', 'Josefa', 'Tomás', 'Antonia', 'Joaquín', 'Isidora', 'Agustín', 'Florencia', 'Cristóbal', 'Martina', 'Sebastián', 'Fernanda', 'Diego', 'Javiera', 'Nicolás', 'Constanza', 'Felipe', 'Trinidad', 'Ignacio', 'Daniela'];
const APELLIDOS = ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Rodríguez', 'López', 'Fuentes', 'Hernández', 'Torres', 'Araya', 'Flores', 'Espinoza', 'Valenzuela', 'Castillo', 'Tapia', 'Reyes', 'Gutiérrez'];

const rut = (cuerpo: number) => `${cuerpo}-${calcularDv(cuerpo)}`;
const quitarTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const correo = (n: string, a: string, rutPersona: string) =>
  `${quitarTildes(n).toLowerCase()}.${quitarTildes(a).toLowerCase()}${rutPersona.slice(-5, -2)}@correo.test`;

function fechaRelativa(dias: number, hora: number, minuto = 0): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + dias);
  // Hora de Chile continental en verano (UTC-3).
  d.setUTCHours(hora + 3, minuto, 0, 0);
  return d;
}

interface PersonaSemilla {
  rut: string;
  nombres: string;
  apellidos: string;
  password?: boolean;
}

async function main() {
  const config = cargarConfig();
  if (config.NODE_ENV === 'production') throw new Error('La semilla está prohibida en producción');
  if (!config.DATABASE_URL_OWNER) throw new Error('Falta DATABASE_URL_OWNER');

  const db = new Client({ connectionString: config.DATABASE_URL_OWNER });
  await db.connect();
  const hash = await bcrypt.hash(PASSWORD_DEV, 10);

  try {
    await db.query('BEGIN');
    await db.query(
      'TRUNCATE auditoria, eventos_salida, asistencias, citaciones, membresias, credenciales_locales, personas, organizaciones RESTART IDENTITY CASCADE',
    );

    const crearOrg = async (tipo: string, nombre: string, corto: string, padre: string | null) =>
      (
        await db.query<{ id: string }>(
          'INSERT INTO organizaciones (tipo, nombre, nombre_corto, padre_id) VALUES ($1,$2,$3,$4) RETURNING id',
          [tipo, nombre, corto, padre],
        )
      ).rows[0].id;

    const cuerpo = await crearOrg('cuerpo', 'Cuerpo de Bomberos de Valle Alto', 'CB Valle Alto', null);
    const primera = await crearOrg('compania', 'Primera Compañía de Bomberos "Bomba Cordillera"', '1ª Compañía', cuerpo);
    const segunda = await crearOrg('compania', 'Segunda Compañía de Bomberos "Bomba Esperanza"', '2ª Compañía', cuerpo);

    const crearPersona = async (p: PersonaSemilla) => {
      const id = (
        await db.query<{ id: string }>(
          'INSERT INTO personas (rut, nombres, apellidos, email, telefono) VALUES ($1,$2,$3,$4,$5) RETURNING id',
          [p.rut, p.nombres, p.apellidos, correo(p.nombres, p.apellidos.split(' ')[0], p.rut), `+569${Math.floor(10000000 + azar() * 89999999)}`],
        )
      ).rows[0].id;
      if (p.password) {
        await db.query('INSERT INTO credenciales_locales (persona_id, password_hash) VALUES ($1,$2)', [id, hash]);
      }
      return id;
    };

    const membresia = (org: string, persona: string, rol: string, cargo: string | null, registro: number, ingreso: string, estado = 'activo') =>
      db.query(
        'INSERT INTO membresias (organizacion_id, persona_id, rol, cargo, numero_registro, fecha_ingreso, estado) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [org, persona, rol, cargo, String(registro), ingreso, estado],
      );

    // --- Usuarios de prueba -------------------------------------------------
    const directora = await crearPersona({ rut: rut(11111111), nombres: 'Carolina', apellidos: 'Sepúlveda Araya', password: true });
    const capitan = await crearPersona({ rut: rut(22222222), nombres: 'Rodrigo', apellidos: 'Fuentes Tapia', password: true });
    const voluntaria = await crearPersona({ rut: rut(33333333), nombres: 'Javiera', apellidos: 'Muñoz Reyes', password: true });
    const directorSegunda = await crearPersona({ rut: rut(44444444), nombres: 'Andrés', apellidos: 'Castillo Morales', password: true });

    await membresia(primera, directora, 'admin', 'Directora', 101, '2009-03-14');
    await membresia(primera, capitan, 'oficial', 'Capitán', 132, '2012-06-02');
    await membresia(primera, voluntaria, 'voluntario', null, 245, '2021-08-21');
    await membresia(segunda, directora, 'oficial', 'Inspectora de Cuerpo', 87, '2015-01-10');
    await membresia(segunda, directorSegunda, 'admin', 'Director', 64, '2006-11-30');

    // --- Resto de la dotación (sin credenciales) -----------------------------
    const cargos1 = ['Teniente 1°', 'Teniente 2°', 'Secretario', 'Tesorera', 'Maquinista', 'Ayudante'];
    const cargos2 = ['Capitana', 'Teniente 1°', 'Secretaria', 'Tesorero'];
    const dotacion1: string[] = [directora, capitan, voluntaria];
    const dotacion2: string[] = [directora, directorSegunda];
    let cuerpoRut = 15234001;

    const poblar = async (org: string, cantidad: number, cargos: string[], dotacion: string[], registroBase: number) => {
      for (let i = 0; i < cantidad; i++) {
        const nombres = elegir(NOMBRES);
        const apellidos = `${elegir(APELLIDOS)} ${elegir(APELLIDOS)}`;
        cuerpoRut += 1 + Math.floor(azar() * 900);
        const id = await crearPersona({ rut: rut(cuerpoRut), nombres, apellidos });
        const anio = 2000 + Math.floor(azar() * 25);
        const estado = i === cantidad - 1 ? 'honorario' : i === cantidad - 2 ? 'suspendido' : 'activo';
        await membresia(org, id, 'voluntario', cargos[i] ?? null, registroBase + i, `${anio}-0${1 + Math.floor(azar() * 9)}-1${Math.floor(azar() * 9)}`, estado);
        if (estado === 'activo') dotacion.push(id);
      }
    };
    await poblar(primera, 22, cargos1, dotacion1, 150);
    await poblar(segunda, 12, cargos2, dotacion2, 90);

    // --- Citaciones y asistencia ---------------------------------------------
    const crearCitaciones = async (org: string, creador: string, dotacion: string[], pasadas: number) => {
      const plan: Array<[string, string, string, number]> = [
        ['academia', 'Academia de rescate vehicular', 'Cuartel', 20],
        ['ejercicio', 'Ejercicio de material mayor', 'Patio del cuartel', 10],
        ['reunion', 'Reunión ordinaria de compañía', 'Sala de sesiones', 21],
        ['academia', 'Academia de primeros auxilios', 'Cuartel', 20],
        ['ejercicio', 'Ejercicio combinado con la 3ª', 'Estadio municipal', 9],
        ['guardia', 'Guardia nocturna de fin de semana', 'Cuartel', 22],
        ['academia', 'Academia de materiales peligrosos', 'Cuartel General', 19],
        ['ceremonia', 'Ceremonia de aniversario', 'Plaza de Armas', 11],
      ];
      for (let i = 0; i < pasadas; i++) {
        const [tipo, titulo, lugar, hora] = plan[i % plan.length];
        const inicio = fechaRelativa(-7 * (i + 1) - Math.floor(azar() * 3), hora, 30);
        const fin = new Date(inicio.getTime() + 2.5 * 3600_000);
        const citacion = (
          await db.query<{ id: string }>(
            `INSERT INTO citaciones (organizacion_id, tipo, titulo, lugar, inicio, fin, obligatoria, estado, creada_por)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'cerrada',$8) RETURNING id`,
            [org, tipo, titulo, lugar, inicio, fin, tipo !== 'ceremonia', creador],
          )
        ).rows[0].id;
        for (const persona of dotacion) {
          const r = azar();
          const estado = r < 0.68 ? 'presente' : r < 0.78 ? 'atrasado' : r < 0.9 ? 'justificado' : 'ausente';
          await db.query(
            `INSERT INTO asistencias (organizacion_id, citacion_id, persona_id, estado, registrado_por, registrado_en)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [org, citacion, persona, estado, creador, fin],
          );
        }
      }
      const proximas: Array<[string, string, string, number, number]> = [
        ['academia', 'Academia de técnicas de ventilación', 'Cuartel', 3, 20],
        ['reunion', 'Reunión ordinaria de compañía', 'Sala de sesiones', 8, 21],
        ['ejercicio', 'Ejercicio nocturno con escala telescópica', 'Patio del cuartel', 12, 22],
      ];
      for (const [tipo, titulo, lugar, dias, hora] of proximas) {
        const inicio = fechaRelativa(dias, hora);
        await db.query(
          `INSERT INTO citaciones (organizacion_id, tipo, titulo, descripcion, lugar, inicio, fin, obligatoria, creada_por)
           VALUES ($1,$2,$3,$4,$5,$6,$7,true,$8)`,
          [org, tipo, titulo, 'Tenida de trabajo completa. Presentarse 15 minutos antes.', lugar, inicio, new Date(inicio.getTime() + 2 * 3600_000), creador],
        );
      }
    };
    await crearCitaciones(primera, capitan, dotacion1, 10);
    await crearCitaciones(segunda, directorSegunda, dotacion2, 5);

    await db.query('COMMIT');
    console.log('Semilla cargada: 1 cuerpo, 2 compañías.');
    console.log('Usuarios de prueba (contraseña ladder123): 11.111.111-1, 22.222.222-2, 33.333.333-3, 44.444.444-4');
  } catch (e) {
    await db.query('ROLLBACK');
    throw e;
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
