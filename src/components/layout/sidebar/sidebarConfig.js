import {
  HiOutlineHome,
  HiOutlineShoppingCart,
  HiOutlineCube,
  HiOutlineTruck,
  HiOutlineCurrencyDollar,
  HiOutlineCog6Tooth,
  HiOutlineBuildingStorefront,
  HiOutlineShieldCheck,
} from 'react-icons/hi2';

export const adminNavigationGroups = [
  {
    id: 'dashboard',
    label: 'Resumen',
    icon: HiOutlineHome,
    to: '/dashboard',
  },
  {
    id: 'ventas',
    label: 'Ventas y Caja',
    icon: HiOutlineShoppingCart,
    items: [
      { to: '/pos', label: 'Punto de Venta (Caja)', modulo: 'pos' },
      { to: '/cierre-caja', label: 'Cierre y Arqueo de Caja', modulo: 'cierre_caja' },
      { to: '/historial', label: 'Historial de Ventas', modulo: 'historial' },
      { to: '/inventario/operaciones', label: 'Historial de Operaciones', modulo: 'inventario' },
      { to: '/clientes', label: 'Directorio de Clientes', modulo: 'clientes' },
      { to: '/cuentas-por-cobrar', label: 'Control de Fiados (CxC)', modulo: 'cxc' },
    ],
  },
  {
    id: 'inventario',
    label: 'Inventario de Productos',
    icon: HiOutlineCube,
    to: '/inventario',
    modulo: 'inventario',
  },
  {
    id: 'compras',
    label: 'Proveedores',
    icon: HiOutlineTruck,
    items: [
      { to: '/proveedores', label: 'Directorio Proveedores', modulo: 'proveedores' },
      { to: '/ordenes-compra', label: 'Registro de Compras', modulo: 'ordenes_compra' },
    ],
  },
  {
    id: 'finanzas',
    label: 'Caja y Tasa del Día',
    icon: HiOutlineCurrencyDollar,
    items: [
      { to: '/tasa-cambio', label: 'Tasa BCV del Día', modulo: 'tasa_cambio' },
      { to: '/reportes', label: 'Reportes de Ventas', modulo: 'reportes' },
      { to: '/asistencia', label: 'Control de Asistencia', modulo: 'asistencia' },
    ],
  },
  {
    id: 'administracion',
    label: 'Ajustes del Sistema',
    icon: HiOutlineCog6Tooth,
    roles: ['admin'],
    items: [
      { to: '/usuarios', label: 'Cajeros y Usuarios', roles: ['admin'] },
      { to: '/configuracion', label: 'Datos del Negocio', roles: ['admin'] },
    ],
  },
  {
    id: 'superadmin',
    label: 'Panel SuperAdmin',
    icon: HiOutlineShieldCheck,
    to: '/superadmin',
    superAdminOnly: true,
  },
];

export const superAdminNavigationGroups = [
  {
    id: 'superadmin',
    label: 'Mis Clientes (SaaS)',
    icon: HiOutlineShieldCheck,
    to: '/superadmin',
    superAdminOnly: true,
  },
];

export const vendedorNavigationGroups = [
  {
    id: 'dashboard',
    label: 'Resumen',
    icon: HiOutlineHome,
    to: '/dashboard',
  },
  {
    id: 'ventas',
    label: 'Ventas',
    icon: HiOutlineBuildingStorefront,
    items: [
      { to: '/pos', label: 'Caja / Cobrar', modulo: 'pos' },
      { to: '/cierre-caja', label: 'Cierre de Mi Turno', modulo: 'cierre_caja' },
      { to: '/clientes', label: 'Clientes', modulo: 'clientes' },
      { to: '/cuentas-por-cobrar', label: 'Fiados Pendientes', modulo: 'cxc' },
    ],
  },
];
