// src/utils/kategoriUtils.js
import React from 'react';
import { 
  RiTimeLine, RiUserLine, RiSettings4Line, RiLeafLine,
  RiFileList3Line, RiToolsLine, RiBuilding4Line, RiBarChartBoxLine,
  RiBox3Line, RiSettings3Line, RiListCheck, RiEditBoxLine,
  RiCheckboxCircleLine, RiSearchLine
} from 'react-icons/ri';

export const SVG_ICON_OPTIONS = [
  { id: 'file', component: <RiFileList3Line /> },
  { id: 'tools', component: <RiToolsLine /> },
  { id: 'building', component: <RiBuilding4Line /> },
  { id: 'chart', component: <RiBarChartBoxLine /> },
  { id: 'archive', component: <RiBox3Line /> },
  { id: 'settings', component: <RiSettings3Line /> },
  { id: 'list', component: <RiListCheck /> },
  { id: 'edit', component: <RiEditBoxLine /> },
  { id: 'check', component: <RiCheckboxCircleLine /> },
  { id: 'search', component: <RiSearchLine /> },
];

export function renderCustomIcon(iconStr, builtinIcon) {
  if (builtinIcon) return builtinIcon;
  if (!iconStr) return <RiFileList3Line />;
  const found = SVG_ICON_OPTIONS.find(o => o.id === iconStr);
  if (found) return found.component;
  return <span>{iconStr}</span>;
}

const BUILTIN_KATEGORIS = [
  {
    id: 'produksi',
    label: 'Checksheet A/T/AK',
    desc: 'Checksheet diisi 3x per shift: Awal, Tengah, dan Akhir. Cocok untuk proses produksi.',
    tipe_db: 'awal_tengah_akhir',
    tipe_db_arr: ['awal_tengah_akhir', 'produksi'],
    icon: <RiTimeLine />,
    iconStr: '⏱️',
    color: '#2563EB',
    bg: '#EFF6FF',
    badge: 'badge-blue',
    isBuiltin: true,
  },
  {
    id: 'man_power',
    label: 'Checksheet Man Power',
    desc: 'Checksheet kehadiran dan kinerja operator/tenaga kerja. Diisi sekali per hari.',
    tipe_db: 'harian',
    tipe_db_arr: ['harian', 'man_power'],
    icon: <RiUserLine />,
    iconStr: '👷',
    color: '#16A34A',
    bg: '#F0FDF4',
    badge: 'badge-green',
    isBuiltin: true,
    comingSoon: true,
  },
  {
    id: 'machine',
    label: 'Checksheet Machine',
    desc: 'Checksheet pemeriksaan kondisi dan performa mesin. Shift A & B atau custom.',
    tipe_db: 'shift_ab / custom',
    tipe_db_arr: ['shift_ab', 'custom', 'machine'],
    icon: <RiSettings4Line />,
    iconStr: '⚙️',
    color: '#7C3AED',
    bg: '#F5F3FF',
    badge: 'badge-purple',
    isBuiltin: true,
    comingSoon: true,
  },
  {
    id: 'material',
    label: 'Checksheet Material',
    desc: 'Checksheet penerimaan dan pengecekan material baku.',
    tipe_db: 'awal_tengah_akhir',
    tipe_db_arr: ['material'],
    icon: <RiLeafLine />,
    iconStr: '🌿',
    color: '#EA580C',
    bg: '#FFF7ED',
    badge: 'badge-orange',
    isBuiltin: true,
    comingSoon: true,
  },
];

const STORAGE_KEY = 'henkaten_custom_kategori';

export function loadCustomKategoris() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export function saveCustomKategoris(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

// Menggabungkan builtin dan custom
export function getAllKategori() {
  const customList = loadCustomKategoris();
  return [...BUILTIN_KATEGORIS, ...customList];
}

// Untuk UI list page
export function getKategoriForListPage() {
  const all = getAllKategori();
  return all.map(k => ({
    id: k.id,
    label: k.label,
    desc: k.desc,
    tipe: k.isBuiltin ? (k.tipe_db_arr || [k.tipe_db]) : [k.id, k.tipe_db].filter(Boolean),
    icon: k.icon || renderCustomIcon(k.iconStr, null),
    color: k.color,
    bg: k.bg || (k.color + '18'),
    badge: k.badge || 'badge-gray',
    comingSoon: k.comingSoon,
  }));
}
