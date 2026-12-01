// Catálogo de 45 cartas: 15 por elemento, 3 por cada poder (1-5). `ic` es el ícono que distingue a cada criatura.
const C=(id,nombre,el,pw,ic)=>({id,nombre,el,pw,ic});
export const CATALOG=[
  C(1,'Chispita Tímida','fuego',1,'✨'),C(2,'Fósforo Saltarín','fuego',1,'🧨'),C(3,'Brasa Dormilona','fuego',1,'💤'),
  C(4,'Zorro Mechero','fuego',2,'🦊'),C(5,'Sapo Volcánico','fuego',2,'🦎'),C(6,'Avispa Ígnea','fuego',2,'🐝'),
  C(7,'Sabueso de Ceniza','fuego',3,'🐕'),C(8,'Cabra Pirotécnica','fuego',3,'🐐'),C(9,'Búho de Hollín','fuego',3,'🦉'),
  C(10,'Gólem de Magma','fuego',4,'🌋'),C(11,'Grifo Solar','fuego',4,'🦅'),C(12,'Toro Caldera','fuego',4,'🐂'),
  C(13,'Dragón Supernova','fuego',5,'🐉'),C(14,'Fénix Apocalíptico','fuego',5,'🪶'),C(15,'Titán del Núcleo','fuego',5,'☀️'),
  C(16,'Gotita Curiosa','agua',1,'💧'),C(17,'Renacuajo Burbuja','agua',1,'🐠'),C(18,'Caracol de Rocío','agua',1,'🐌'),
  C(19,'Nutria Surfera','agua',2,'🦦'),C(20,'Pez Globo Chorro','agua',2,'🐡'),C(21,'Cangrejo Espuma','agua',2,'🦀'),
  C(22,'Foca Glacial','agua',3,'🦭'),C(23,'Garza de Niebla','agua',3,'🦢'),C(24,'Tortuga Coralina','agua',3,'🐢'),
  C(25,'Tiburón Torrente','agua',4,'🦈'),C(26,'Elemental de Marea','agua',4,'🌊'),C(27,'Serpiente Abisal','agua',4,'🐍'),
  C(28,'Leviatán del Abismo','agua',5,'🐋'),C(29,'Kraken Maremoto','agua',5,'🐙'),C(30,'Dragón de Tifón','agua',5,'🐲'),
  C(31,'Brote Tímido','planta',1,'🌱'),C(32,'Hongo Saltarín','planta',1,'🍄'),C(33,'Diente de León','planta',1,'🌼'),
  C(34,'Erizo de Cactus','planta',2,'🌵'),C(35,'Rana Nenúfar','planta',2,'🐸'),C(36,'Ardilla Bellota','planta',2,'🐿️'),
  C(37,'Lobo de Zarzas','planta',3,'🐺'),C(38,'Mantis Hoja','planta',3,'🦗'),C(39,'Jabalí de Musgo','planta',3,'🐗'),
  C(40,'Ent Guardián','planta',4,'🌳'),C(41,'Planta Carnívora','planta',4,'🌺'),C(42,'Gorila de Lianas','planta',4,'🦍'),
  C(43,'Behemot Secuoya','planta',5,'🦣'),C(44,'Hidra de Raíces','planta',5,'🌿'),C(45,'Coloso del Bosque','planta',5,'🌲'),
];
export const byId=Object.fromEntries(CATALOG.map(c=>[c.id,c]));
