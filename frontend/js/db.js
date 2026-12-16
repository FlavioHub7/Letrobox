import { RECOMMENDER_MOVIES } from './recommender-movies.js';
import { SYSTEM_CATALOG_MOVIES } from './catalog-seed.js';

// ==========================================================================
// Configuração da API REST DevCine (Node.js + MySQL no Easypanel)
// Lê VITE_API_URL do .env (fallback para localStorage quando offline)
// ==========================================================================
const API_URL = (import.meta?.env?.VITE_API_URL || 'https://devhub-devcine-api.k6fcpj.easypanel.host').replace(/\/+$/, '');

// ==========================================================================
// Configuração Multi-Bases / Unidades DevCine
// ==========================================================================
export const DEFAULT_PUBLIC_TENANT_SLUG = 'devcine-iraja';

export const TENANT_UNITS = {
  devcine: {
    slug: 'devcine',
    name: 'DevCine Matriz',
    dbName: 'devcine',
    subtitle: 'Todos os Gêneros',
    isMatriz: true,
    requiresSuperAdmin: true,
    allowedCategories: null,
    genreKeywords: null
  },
  'devcine-iraja': {
    slug: 'devcine-iraja',
    name: 'DevCine Irajá',
    dbName: 'devcine_iraja',
    subtitle: 'Ação & Terror',
    requiresSuperAdmin: false,
    allowedCategories: ['all', 'rented', 'high', 'low', 'action', 'horror', 'friends'],
    genreKeywords: ['action', 'ação', 'acao', 'horror', 'terror']
  },
  'devcine-olaria': {
    slug: 'devcine-olaria',
    name: 'DevCine Olaria',
    dbName: 'devcine_olaria',
    subtitle: 'Comédia & Drama',
    requiresSuperAdmin: false,
    allowedCategories: ['all', 'rented', 'high', 'low', 'comedy', 'drama', 'friends'],
    genreKeywords: ['comedy', 'comédia', 'comedia', 'drama']
  },
  'devcine-ramos': {
    slug: 'devcine-ramos',
    name: 'DevCine Ramos',
    dbName: 'devcine_ramos',
    subtitle: 'Suspense & Super-Heróis',
    requiresSuperAdmin: false,
    allowedCategories: ['all', 'rented', 'high', 'low', 'superheroes', 'friends'],
    genreKeywords: [
      'thriller', 'suspense', 'mystery', 'mistério', 'misterio',
      'batman', 'spider', 'avengers', 'iron man', 'superman', 'thor',
      'joker', 'coring', 'deadpool', 'logan', 'x-men', 'guardians',
      'wonder woman', 'aquaman', 'black panther', 'homem-aranha',
      'vingadores', 'cavaleiro das trevas', 'homem de ferro', 'super-her'
    ]
  }
};

export function getCurrentSessionUser() {
  try {
    const raw =
      sessionStorage.getItem('devcine_user') ||
      localStorage.getItem('devcine_user') ||
      sessionStorage.getItem('lexcine_user') ||
      localStorage.getItem('lexcine_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && (parsed.username || parsed.email) ? parsed : null;
  } catch (_) {
    return null;
  }
}

export function hasSuperAdminAccess(user = getCurrentSessionUser()) {
  if (!user) return false;
  if (isSuperAdmin(user.username) || isSuperAdmin(user.email)) return true;
  if (user.role === 'user' || user.role === 'admin') return false;
  return Boolean(
    user.isSuperAdmin ||
    user.role === 'super_admin'
  );
}

const USER_TENANTS_MAP_KEY = 'devcine_user_tenants_map';
const USER_ADMIN_TENANTS_MAP_KEY = 'devcine_user_admin_tenants_map';
const USER_STATUS_MAP_KEY = 'devcine_user_status_map';

function getCleanHandleLocal(input) {
  return String(input || '').trim().toLowerCase().replace(/^@/, '');
}

function parseAclWalletRecord(walletData) {
  if (!walletData) return null;
  let txs = walletData.transactions ?? walletData.transacoes ?? [];
  if (typeof txs === 'string') {
    try { txs = JSON.parse(txs); } catch (_) { txs = []; }
  }
  if (!Array.isArray(txs)) return null;
  const entry = txs.find((t) => t && t.type === 'tenant_acl' && Array.isArray(t.slugs));
  if (!entry) return null;
  const accountStatus = entry.accountStatus === 'inactive'
    ? 'inactive'
    : (entry.accountStatus === 'deleted' ? 'deleted' : 'active');
  const slugs = accountStatus === 'active'
    ? Array.from(
        new Set(
          entry.slugs.filter((s) => Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
        )
      )
    : [];
  const rawSavedSlugs = Array.from(
    new Set(
      entry.slugs.filter((s) => Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
    )
  );
  const adminSlugs = accountStatus === 'active' && Array.isArray(entry.adminSlugs)
    ? Array.from(
        new Set(
          entry.adminSlugs.filter((s) => slugs.includes(s) && Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
        )
      )
    : [];
  const rawAdminSlugs = Array.isArray(entry.adminSlugs)
    ? Array.from(
        new Set(
          entry.adminSlugs.filter((s) => rawSavedSlugs.includes(s) && Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
        )
      )
    : [];
  return { slugs, adminSlugs, rawSavedSlugs, rawAdminSlugs, accountStatus };
}

function parseAclWalletSlugs(walletData) {
  const rec = parseAclWalletRecord(walletData);
  return rec ? rec.slugs : null;
}

export function getLocalUserTenantsMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_TENANTS_MAP_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (_) {
    return {};
  }
}

export function saveLocalUserTenantsMap(map) {
  try {
    localStorage.setItem(USER_TENANTS_MAP_KEY, JSON.stringify(map || {}));
  } catch (_) {}
}

export function getLocalUserAdminTenantsMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_ADMIN_TENANTS_MAP_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (_) {
    return {};
  }
}

export function saveLocalUserAdminTenantsMap(map) {
  try {
    localStorage.setItem(USER_ADMIN_TENANTS_MAP_KEY, JSON.stringify(map || {}));
  } catch (_) {}
}

export function getLocalUserStatusMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_STATUS_MAP_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch (_) {
    return {};
  }
}

export function saveLocalUserStatusMap(map) {
  try {
    localStorage.setItem(USER_STATUS_MAP_KEY, JSON.stringify(map || {}));
  } catch (_) {}
}

function syncSessionUserAllowedTenants(user, slugs, adminSlugs = null, accountStatus = null) {
  if (!user) return;
  user.allowedTenants = slugs;
  if (Array.isArray(adminSlugs)) {
    user.adminTenants = adminSlugs;
  }
  if (accountStatus) {
    user.accountStatus = accountStatus;
  }
  try {
    const keys = ['devcine_user', 'lexcine_user'];
    keys.forEach((k) => {
      const lsRaw = localStorage.getItem(k);
      if (lsRaw) {
        const parsed = JSON.parse(lsRaw);
        if (getCleanHandleLocal(parsed.username || parsed.email) === getCleanHandleLocal(user.username || user.email)) {
          localStorage.setItem(k, JSON.stringify({
            ...parsed,
            allowedTenants: slugs,
            adminTenants: Array.isArray(adminSlugs) ? adminSlugs : (parsed.adminTenants || []),
            accountStatus: accountStatus || parsed.accountStatus || 'active',
            role: user.role || parsed.role,
            isSuperAdmin: Boolean(user.isSuperAdmin)
          }));
        }
      }
      const ssRaw = sessionStorage.getItem(k);
      if (ssRaw) {
        const parsed = JSON.parse(ssRaw);
        if (getCleanHandleLocal(parsed.username || parsed.email) === getCleanHandleLocal(user.username || user.email)) {
          sessionStorage.setItem(k, JSON.stringify({
            ...parsed,
            allowedTenants: slugs,
            adminTenants: Array.isArray(adminSlugs) ? adminSlugs : (parsed.adminTenants || []),
            accountStatus: accountStatus || parsed.accountStatus || 'active',
            role: user.role || parsed.role,
            isSuperAdmin: Boolean(user.isSuperAdmin)
          }));
        }
      }
    });
  } catch (_) {}
}

export function getUserAdminTenants(user = getCurrentSessionUser()) {
  if (!user) return [];
  if (hasSuperAdminAccess(user)) {
    return Object.keys(TENANT_UNITS);
  }
  const allowed = getUserAllowedTenants(user);
  const filterValidAdmin = (arr) =>
    Array.isArray(arr)
      ? Array.from(new Set(arr)).filter((s) => allowed.includes(s) && Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
      : [];

  if (Array.isArray(user.adminTenants)) {
    return filterValidAdmin(user.adminTenants);
  }
  const adminMap = getLocalUserAdminTenantsMap();
  const handle = getCleanHandleLocal(user.username || user.email || '');
  if (handle && Array.isArray(adminMap[handle])) {
    return filterValidAdmin(adminMap[handle]);
  }
  return [];
}

export function hasBaseAdminAccess(slug, user = getCurrentSessionUser()) {
  if (!user || !slug) return false;
  if (hasSuperAdminAccess(user)) return true;
  if (TENANT_UNITS[slug]?.requiresSuperAdmin) return false;
  return getUserAdminTenants(user).includes(slug);
}

export function hasAnyAdminAccess(user = getCurrentSessionUser()) {
  if (!user) return false;
  return hasSuperAdminAccess(user) || getUserAdminTenants(user).length > 0;
}

export function canManageTenantUsers(slug, user = getCurrentSessionUser()) {
  if (!user || !slug || !TENANT_UNITS[slug]) return false;
  if (hasSuperAdminAccess(user)) return !TENANT_UNITS[slug].requiresSuperAdmin;
  return !TENANT_UNITS[slug].requiresSuperAdmin && hasBaseAdminAccess(slug, user);
}

export function getUserAllowedTenants(user = getCurrentSessionUser()) {
  if (!user) return [];
  if (hasSuperAdminAccess(user)) {
    return Object.keys(TENANT_UNITS);
  }
  const filterValidBranch = (arr) =>
    Array.isArray(arr)
      ? Array.from(new Set(arr)).filter((s) => Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
      : [];

  if (Array.isArray(user.allowedTenants)) {
    return filterValidBranch(user.allowedTenants);
  }
  const map = getLocalUserTenantsMap();
  const handle = getCleanHandleLocal(user.username || user.email || '');
  if (handle && Array.isArray(map[handle])) {
    return filterValidBranch(map[handle]);
  }
  return [];
}

export function canAccessTenant(slug, user = getCurrentSessionUser()) {
  const target = TENANT_UNITS[slug];
  if (!target) return false;
  if (hasSuperAdminAccess(user)) return true;
  if (target.requiresSuperAdmin) return false;
  if (!user) return false;
  return getUserAllowedTenants(user).includes(slug);
}

export function getActiveTenant(user = getCurrentSessionUser()) {
  if (!user) {
    return TENANT_UNITS[DEFAULT_PUBLIC_TENANT_SLUG];
  }
  const isSuper = hasSuperAdminAccess(user);
  const allowed = getUserAllowedTenants(user);
  if (!isSuper && allowed.length === 0) {
    try {
      if (localStorage.getItem('devcine_active_tenant')) {
        localStorage.removeItem('devcine_active_tenant');
      }
    } catch (_) {}
    return {
      slug: '',
      name: 'Sem Unidade Vinculada',
      subtitle: 'Aguardando liberação do Super Admin',
      dbName: 'nenhuma',
      genreKeywords: [],
      allowedCategories: [],
      requiresSuperAdmin: false,
      noAccess: true
    };
  }
  const fallback = isSuper ? TENANT_UNITS.devcine : TENANT_UNITS[allowed[0]];
  try {
    const saved = localStorage.getItem('devcine_active_tenant');
    if (saved && TENANT_UNITS[saved] && canAccessTenant(saved, user)) {
      return TENANT_UNITS[saved];
    }
    if (saved !== fallback.slug) {
      localStorage.setItem('devcine_active_tenant', fallback.slug);
    }
    return fallback;
  } catch (_) {
    return fallback;
  }
}

export function setActiveTenant(slug, user = getCurrentSessionUser()) {
  if (!canAccessTenant(slug, user)) {
    const fallback = getActiveTenant(user);
    return { ...fallback, accessDenied: true };
  }
  const target = TENANT_UNITS[slug];
  try {
    localStorage.setItem('devcine_active_tenant', target.slug);
  } catch (_) {}
  return target;
}

export async function fetchUserAllowedTenants(user = getCurrentSessionUser()) {
  if (!user) return [];
  if (hasSuperAdminAccess(user)) {
    const allSlugs = Object.keys(TENANT_UNITS);
    syncSessionUserAllowedTenants(user, allSlugs, allSlugs);
    return allSlugs;
  }
  const handle = getCleanHandleLocal(user.username || user.email || '');
  const applyRemoteSlugs = (slugs, adminSlugs = [], accountStatus = 'active') => {
    const map = getLocalUserTenantsMap();
    const adminMap = getLocalUserAdminTenantsMap();
    const statusMap = getLocalUserStatusMap();
    if (handle) {
      map[handle] = accountStatus === 'active' ? slugs : [];
      adminMap[handle] = accountStatus === 'active' ? adminSlugs : [];
      statusMap[handle] = accountStatus;
      saveLocalUserTenantsMap(map);
      saveLocalUserAdminTenantsMap(adminMap);
      saveLocalUserStatusMap(statusMap);
    }
    const finalSlugs = accountStatus === 'active' ? slugs : [];
    const finalAdmins = accountStatus === 'active' ? adminSlugs : [];
    syncSessionUserAllowedTenants(user, finalSlugs, finalAdmins, accountStatus);
    return finalSlugs;
  };

  if (handle) {
    try {
      const aclWallet = await apiRequest(`/api/wallets/${encodeURIComponent(`__acl_${handle}`)}`);
      const rec = parseAclWalletRecord(aclWallet);
      if (rec && rec.accountStatus !== 'active') {
        return applyRemoteSlugs([], [], rec.accountStatus);
      }
    } catch (_) {}
  }

  try {
    const queryUser = encodeURIComponent(user.username || user.email || '');
    const rows = await apiRequest(`/api/empresas?username=${queryUser}`);
    if (Array.isArray(rows)) {
      const slugs = Array.from(
        new Set(
          rows
            .map((r) => r.slug)
            .filter((s) => Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
        )
      );
      const adminSlugs = Array.from(
        new Set(
          rows
            .filter((r) => r.user_role === 'admin' || r.funcao === 'admin')
            .map((r) => r.slug)
            .filter((s) => slugs.includes(s))
        )
      );
      return applyRemoteSlugs(slugs, adminSlugs, 'active');
    }
  } catch (_) {
    // Fallback automático via MySQL cloud bridge caso a API remota ainda não tenha /api/empresas
  }

  if (handle) {
    try {
      const aclWallet = await apiRequest(`/api/wallets/${encodeURIComponent(`__acl_${handle}`)}`);
      const rec = parseAclWalletRecord(aclWallet);
      if (rec !== null) {
        return applyRemoteSlugs(rec.slugs, rec.adminSlugs, rec.accountStatus);
      }
      if (aclWallet === null) {
        return applyRemoteSlugs([], [], 'active');
      }
    } catch (_) {}
  }

  const map = getLocalUserTenantsMap();
  const adminMap = getLocalUserAdminTenantsMap();
  const statusMap = getLocalUserStatusMap();
  const localStatus = handle && statusMap[handle] ? statusMap[handle] : 'active';
  const localSlugs = localStatus === 'active' && handle && Array.isArray(map[handle])
    ? map[handle].filter((s) => Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
    : [];
  const localAdminSlugs = localStatus === 'active' && handle && Array.isArray(adminMap[handle])
    ? adminMap[handle].filter((s) => localSlugs.includes(s))
    : [];
  syncSessionUserAllowedTenants(user, localSlugs, localAdminSlugs, localStatus);
  return localSlugs;
}

const userLinkChains = new Map();

export async function setUserTenantLink(username, slug, linked, options = {}) {
  const adminUser = options?.adminUser || getCurrentSessionUser();
  if (!canManageTenantUsers(slug, adminUser)) {
    return { success: false, message: 'Sem permissão para gerenciar usuários desta base.' };
  }
  const target = TENANT_UNITS[slug];
  if (!target) {
    return { success: false, message: 'Base inválida.' };
  }
  const cleanHandle = getCleanHandleLocal(username);
  if (!cleanHandle) {
    return { success: false, message: 'Usuário inválido.' };
  }

  const isSuper = hasSuperAdminAccess(adminUser);

  const runTask = async () => {
    const map = getLocalUserTenantsMap();
    const adminMap = getLocalUserAdminTenantsMap();
    const baseList = Array.isArray(options?.currentLinked)
      ? options.currentLinked
      : (Array.isArray(map[cleanHandle]) ? map[cleanHandle] : []);
    const baseAdminList = Array.isArray(options?.currentAdmin)
      ? options.currentAdmin
      : (Array.isArray(adminMap[cleanHandle]) ? adminMap[cleanHandle] : []);

    const nextSet = new Set(baseList.filter((s) => Boolean(TENANT_UNITS[s])));
    const nextAdminSet = new Set(baseAdminList.filter((s) => Boolean(TENANT_UNITS[s])));

    if (linked) {
      nextSet.add(slug);
      if (isSuper && options?.role === 'admin') {
        nextAdminSet.add(slug);
      } else if (isSuper && options?.role === 'user') {
        nextAdminSet.delete(slug);
      }
    } else {
      nextSet.delete(slug);
      nextAdminSet.delete(slug);
    }

    const nextList = Array.from(nextSet);
    const nextAdminList = Array.from(nextAdminSet).filter((s) => nextSet.has(s));
    map[cleanHandle] = nextList;
    adminMap[cleanHandle] = nextAdminList;
    saveLocalUserTenantsMap(map);
    saveLocalUserAdminTenantsMap(adminMap);

    const adminHeaders = adminUser?.username ? { 'X-User-Handle': adminUser.username } : {};
    const targetFuncao = isSuper && nextAdminList.includes(slug) ? 'admin' : 'user';
    let cloudSynced = false;
    try {
      if (linked) {
        await apiRequest('/api/usuario-empresa', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({
            username: `@${cleanHandle}`,
            slug,
            funcao: target.requiresSuperAdmin ? 'super_admin' : targetFuncao
          })
        });
      } else {
        await apiRequest('/api/usuario-empresa/unlink', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({
            username: `@${cleanHandle}`,
            slug
          })
        });
      }
      cloudSynced = true;
    } catch (_) {
      // Fallback MySQL cloud bridge: persiste o vínculo em carteiras_usuario (__acl_<user>)
      try {
        await apiRequest('/api/wallets', {
          method: 'POST',
          headers: adminHeaders,
          body: JSON.stringify({
            username: `__acl_${cleanHandle}`,
            balance: 0,
            transactions: [
              {
                type: 'tenant_acl',
                slugs: nextList,
                adminSlugs: nextAdminList,
                updatedAt: new Date().toISOString()
              }
            ]
          })
        });
        cloudSynced = true;
      } catch (err2) {
        console.warn('[API MySQL fallback] Vínculo salvo localmente:', err2.message);
      }
    }

    return { success: true, cloudSynced, linkedTenants: nextList, adminTenants: nextAdminList };
  };

  const prevChain = userLinkChains.get(cleanHandle) || Promise.resolve();
  const queued = prevChain.catch(() => {}).then(runTask);
  userLinkChains.set(cleanHandle, queued);
  return queued;
}

export async function setUserBaseAdmin(username, slug, isBaseAdmin, options = {}) {
  const adminUser = options?.adminUser || getCurrentSessionUser();
  if (!hasSuperAdminAccess(adminUser)) {
    return { success: false, message: 'Apenas o Super Admin pode conceder ou remover Admin de base.' };
  }
  return setUserTenantLink(username, slug, true, {
    ...options,
    adminUser,
    role: isBaseAdmin ? 'admin' : 'user'
  });
}

export async function setUserAccountStatus(username, nextStatus, options = {}) {
  const adminUser = options?.adminUser || getCurrentSessionUser();
  if (!hasSuperAdminAccess(adminUser)) {
    return { success: false, message: 'Apenas o Super Admin pode inativar ou reativar contas.' };
  }
  const cleanHandle = getCleanHandleLocal(username);
  if (!cleanHandle || cleanHandle === 'flaviohub7' || cleanHandle === 'admin' || isSuperAdmin(username)) {
    return { success: false, message: 'Esta conta Super Admin não pode ser inativada.' };
  }

  const normalizedStatus = nextStatus === 'inactive' ? 'inactive' : 'active';
  const statusMap = getLocalUserStatusMap();
  statusMap[cleanHandle] = normalizedStatus;
  saveLocalUserStatusMap(statusMap);

  const map = getLocalUserTenantsMap();
  const adminMap = getLocalUserAdminTenantsMap();
  const preservedSlugs = Array.isArray(options?.currentLinked)
    ? options.currentLinked
    : (Array.isArray(map[cleanHandle]) ? map[cleanHandle] : []);
  const preservedAdmins = Array.isArray(options?.currentAdmin)
    ? options.currentAdmin
    : (Array.isArray(adminMap[cleanHandle]) ? adminMap[cleanHandle] : []);

  const adminHeaders = adminUser?.username ? { 'X-User-Handle': adminUser.username } : {};
  let cloudSynced = false;

  try {
    await apiRequest('/api/profiles/status', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        username: `@${cleanHandle}`,
        active: normalizedStatus === 'active',
        status: normalizedStatus
      })
    });
    cloudSynced = true;
  } catch (_) {}

  try {
    let existingSlugs = preservedSlugs;
    let existingAdmins = preservedAdmins;
    try {
      const existingAcl = await apiRequest(`/api/wallets/${encodeURIComponent(`__acl_${cleanHandle}`)}`, { headers: adminHeaders });
      const rec = parseAclWalletRecord(existingAcl);
      if (rec) {
        existingSlugs = rec.rawSavedSlugs;
        existingAdmins = rec.rawAdminSlugs;
      }
    } catch (_) {}

    await apiRequest('/api/wallets', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        username: `__acl_${cleanHandle}`,
        balance: 0,
        transactions: [
          {
            type: 'tenant_acl',
            slugs: existingSlugs,
            adminSlugs: existingAdmins,
            accountStatus: normalizedStatus,
            updatedAt: new Date().toISOString()
          }
        ]
      })
    });
    cloudSynced = true;
  } catch (_) {}

  return { success: true, cloudSynced, status: normalizedStatus };
}

export async function deleteUserAccountPermanently(username, options = {}) {
  const adminUser = options?.adminUser || getCurrentSessionUser();
  if (!hasSuperAdminAccess(adminUser)) {
    return { success: false, message: 'Apenas o Super Admin pode excluir contas.' };
  }
  const cleanHandle = getCleanHandleLocal(username);
  if (!cleanHandle || cleanHandle === 'flaviohub7' || cleanHandle === 'admin' || isSuperAdmin(username)) {
    return { success: false, message: 'Esta conta Super Admin não pode ser excluída.' };
  }

  // Remove caches locais do usuário
  try {
    const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
    Object.keys(accounts).forEach((k) => {
      if (getCleanHandleLocal(accounts[k]?.username || k) === cleanHandle) {
        delete accounts[k];
      }
    });
    localStorage.setItem('lexcine_users_db', JSON.stringify(accounts));

    const map = getLocalUserTenantsMap();
    delete map[cleanHandle];
    saveLocalUserTenantsMap(map);

    const adminMap = getLocalUserAdminTenantsMap();
    delete adminMap[cleanHandle];
    saveLocalUserAdminTenantsMap(adminMap);

    const statusMap = getLocalUserStatusMap();
    statusMap[cleanHandle] = 'deleted';
    saveLocalUserStatusMap(statusMap);

    localStorage.removeItem(`lexcine_wallet_${cleanHandle}`);
    localStorage.removeItem(`lexcine_rentals_${cleanHandle}`);
    localStorage.removeItem(`lexcine_sub_${cleanHandle}`);
  } catch (_) {}

  const adminHeaders = adminUser?.username ? { 'X-User-Handle': adminUser.username } : {};
  let cloudSynced = false;

  try {
    await apiRequest('/api/profiles/delete', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ username: `@${cleanHandle}` })
    });
    cloudSynced = true;
  } catch (_) {}

  // Marca exclusão na bridge MySQL caso a API online ainda esteja na versão anterior
  if (!cloudSynced) {
    try {
      await apiRequest('/api/wallets', {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          username: `__acl_${cleanHandle}`,
          balance: 0,
          transactions: [
            {
              type: 'tenant_acl',
              slugs: [],
              adminSlugs: [],
              accountStatus: 'deleted',
              deletedAt: new Date().toISOString()
            }
          ]
        })
      });
      await apiRequest('/api/wallets', {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          username: `__auth_${cleanHandle}`,
          balance: 0,
          transactions: [
            {
              type: 'user_auth',
              accountStatus: 'deleted',
              deletedAt: new Date().toISOString()
            }
          ]
        })
      });
      cloudSynced = true;
    } catch (_) {}
  }

  return { success: true, cloudSynced, deleted: `@${cleanHandle}` };
}

async function apiRequest(path, options = {}) {
  if (!API_URL) throw new Error('VITE_API_URL não configurada');
  const sessionUser = getCurrentSessionUser();
  const activeTenant = getActiveTenant(sessionUser);
  const { headers: customHeaders, ...restOptions } = options;
  const res = await fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    ...restOptions,
    headers: {
      'Content-Type': 'application/json',
      'X-Tenant-ID': activeTenant?.slug || DEFAULT_PUBLIC_TENANT_SLUG,
      ...(sessionUser?.username ? { 'X-User-Handle': sessionUser.username } : {}),
      ...(customHeaders || {})
    }
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`API ${res.status}: ${errText || res.statusText}`);
  }
  return res.json();
}

// Mantido apenas como stub para compatibilidade caso algum módulo importe
export const supabase = null;

// Lista de usernames e e-mails reconhecidos como Super Admin
export const SUPER_ADMIN_LIST = [
  "@admin",
  "admin@lexcine.com",
  "admin",
  "@flaviohub7",
  "flaviohub7",
  "flaviohub7@gmail.com"
];

// Senha padrão configurada para as contas de Super Admin
export const SUPER_ADMIN_PASSWORD = "admin123";

// Username e perfil padrão do Super Admin
export const SUPER_ADMIN_CONFIG = {
  username: "@flaviohub7",
  email: "flaviohub7@gmail.com",
  role: "super_admin",
  displayName: "Flávio (Super Admin)",
  badge: "👑 SUPER ADMIN",
  password: SUPER_ADMIN_PASSWORD
};

/**
 * Verifica se um determinado username ou e-mail possui privilégios de Super Admin
 * @param {string} input Username ou e-mail do usuário
 */
export function isSuperAdmin(input) {
  if (!input) return false;
  const clean = String(input).trim().toLowerCase();
  const cleanNoAt = clean.replace(/^@/, '');
  return SUPER_ADMIN_LIST.some(admin => {
    const adminClean = admin.toLowerCase();
    const adminNoAt = adminClean.replace(/^@/, '');
    return clean === adminClean || cleanNoAt === adminNoAt;
  }) || cleanNoAt === 'flaviohub7' || cleanNoAt === 'admin';
}

/**
 * Valida a senha para o login de um usuário Super Admin
 * @param {string} password Senha fornecida
 */
export function validateSuperAdminPassword(password) {
  if (!password) return false;
  const customPass = localStorage.getItem('lexcine_superadmin_pass');
  const validPass = customPass || SUPER_ADMIN_PASSWORD;
  return password === validPass;
}

/**
 * Permite alterar a senha do Super Admin no sistema
 * @param {string} newPassword Nova senha do Super Admin
 */
export function setSuperAdminPassword(newPassword) {
  if (!newPassword) return false;
  localStorage.setItem('lexcine_superadmin_pass', newPassword);
  return true;
}

/**
 * Adiciona dinamicamente um novo username à lista de Super Admins na sessão ativa
 */
export function registerSuperAdminUsername(newAdminUsername) {
  if (!newAdminUsername) return;
  const clean = newAdminUsername.trim().toLowerCase();
  if (!SUPER_ADMIN_LIST.includes(clean)) {
    SUPER_ADMIN_LIST.push(clean);
  }
}

/* ==========================================================================
   SQL DE ESTRUTURAÇÃO COMPLETA NO SUPABASE (Reset Limpo & Tabelas Produção)
   ==========================================================================
   Copie e execute o código abaixo no SQL Editor do seu Dashboard Supabase:

-- 1. Apagar tabelas existentes (se necessário resetar)
DROP TABLE IF EXISTS public.blog_posts CASCADE;
DROP TABLE IF EXISTS public.chat_messages CASCADE;
DROP TABLE IF EXISTS public.user_favorites CASCADE;
DROP TABLE IF EXISTS public.user_reviews CASCADE;
DROP TABLE IF EXISTS public.user_profiles CASCADE;

-- 2. Tabela de Perfis de Usuários
CREATE TABLE public.user_profiles (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  username text UNIQUE NOT NULL,
  display_name text,
  email text,
  avatar_url text,
  bio text,
  role text DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'super_admin')),
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Registrar Super Admins
INSERT INTO public.user_profiles (username, display_name, email, role, bio)
VALUES 
  ('@admin', 'Super Admin (DevCine)', 'admin@devcine.com', 'super_admin', 'Administrador Global da Plataforma DevCine'),
  ('@flaviohub7', 'Flávio (Super Admin)', 'flaviohub7@gmail.com', 'super_admin', 'Criador e Administrador Principal do DevCine')
ON CONFLICT (username) DO NOTHING;

-- 3. Tabela de Avaliações e Críticas
CREATE TABLE public.user_reviews (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  username text NOT NULL,
  movie_id text NOT NULL,
  movie_title text,
  movie_poster text,
  rating numeric NOT NULL CHECK (rating >= 0 AND rating <= 5),
  review_text text,
  likes_count integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Tabela de Filmes e Séries Favoritos / Watchlist
CREATE TABLE public.user_favorites (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  username text NOT NULL,
  movie_id text NOT NULL,
  movie_title text,
  movie_poster text,
  media_type text DEFAULT 'movie',
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(username, movie_id)
);

-- 5. Tabela de Mensagens do Chat Direto / Comunidade
CREATE TABLE public.chat_messages (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  sender_username text NOT NULL,
  receiver_username text NOT NULL,
  message text NOT NULL,
  is_read boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Tabela de Posts do Blog / Notícias de Cinema
CREATE TABLE public.blog_posts (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  excerpt text,
  content text NOT NULL,
  category text DEFAULT 'Geral',
  author_username text NOT NULL,
  image_url text,
  likes_count integer DEFAULT 0,
  comments_count integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Tabela de Aluguel de Filmes da Locadora Híbrida (72h)
CREATE TABLE IF NOT EXISTS public.user_rentals (
  id text PRIMARY KEY,
  username text NOT NULL,
  imdb_id text NOT NULL,
  title text NOT NULL,
  poster text,
  price numeric DEFAULT 6.90,
  rented_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  status text DEFAULT 'active' CHECK (status IN ('active', 'returned', 'refunded'))
);

-- 8. Tabela de Saldo e Transações da Carteira Digital
CREATE TABLE IF NOT EXISTS public.user_wallets (
  username text PRIMARY KEY,
  balance numeric DEFAULT 50.00,
  transactions jsonb DEFAULT '[]'::jsonb,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. Configuração de RLS (Row Level Security) e Permissões de Acesso Público
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Acesso total perfis" ON public.user_profiles FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.user_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Acesso total reviews" ON public.user_reviews FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.user_favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Acesso total favoritos" ON public.user_favorites FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Acesso total mensagens" ON public.chat_messages FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Acesso total blog" ON public.blog_posts FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.user_rentals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso total locacoes" ON public.user_rentals;
CREATE POLICY "Acesso total locacoes" ON public.user_rentals FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso total carteira" ON public.user_wallets;
CREATE POLICY "Acesso total carteira" ON public.user_wallets FOR ALL USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
========================================================================== */

/* ==========================================================================
   MÓDULO 0: AUTENTICAÇÃO E CADASTRO DE CONTAS DE USUÁRIOS
   ========================================================================== */

/**
 * Registra uma nova conta de usuário no sistema
 */
async function hashPasswordForCloud(password) {
  const raw = String(password || '');
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(`devcine:${raw}`));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (_) {}
  return btoa(unescape(encodeURIComponent(`devcine:${raw}`)));
}

export async function registerUserAccount({ username, email, password, initialSlugs = null, adminUser = null }) {
  if (!username || !password) return { success: false, message: 'Preencha o nome de usuário e a senha.' };

  const cleanUser = username.startsWith('@') ? username : `@${username}`;
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanHandle = getCleanHandleLocal(cleanUser);

  const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
  const userKey = cleanUser.toLowerCase();

  const isSuper = isSuperAdmin(cleanUser) || isSuperAdmin(cleanEmail);
  const authorizedSlugs = isSuper
    ? Object.keys(TENANT_UNITS)
    : (Array.isArray(initialSlugs) && adminUser
      ? initialSlugs.filter((s) => canManageTenantUsers(s, adminUser))
      : []);

  accounts[userKey] = {
    username: cleanUser,
    email: cleanEmail,
    password: password,
    role: isSuper ? 'super_admin' : 'user',
    allowedTenants: authorizedSlugs,
    adminTenants: isSuper ? Object.keys(TENANT_UNITS) : [],
    created_at: new Date().toISOString()
  };

  localStorage.setItem('lexcine_users_db', JSON.stringify(accounts));

  if (!isSuper) {
    const map = getLocalUserTenantsMap();
    const adminMap = getLocalUserAdminTenantsMap();
    const statusMap = getLocalUserStatusMap();
    map[cleanHandle] = authorizedSlugs;
    adminMap[cleanHandle] = [];
    statusMap[cleanHandle] = 'active';
    saveLocalUserTenantsMap(map);
    saveLocalUserAdminTenantsMap(adminMap);
    saveLocalUserStatusMap(statusMap);
  }

  const passwordHash = await hashPasswordForCloud(password);

  try {
    await apiRequest('/api/profiles', {
      method: 'POST',
      body: JSON.stringify({
        username: cleanUser,
        email: cleanEmail,
        password_hash: passwordHash,
        role: isSuper ? 'super_admin' : 'user'
      })
    });
  } catch (err) {
    console.warn('[API MySQL fallback] Perfil salvo no LocalStorage:', err.message);
  }

  // Persiste credencial verificável na nuvem para logins criados pelo Admin funcionarem em qualquer aparelho
  try {
    await apiRequest('/api/wallets', {
      method: 'POST',
      body: JSON.stringify({
        username: `__auth_${cleanHandle}`,
        balance: 0,
        transactions: [
          {
            type: 'user_auth',
            username: cleanUser,
            email: cleanEmail,
            passwordHash,
            accountStatus: 'active',
            updatedAt: new Date().toISOString()
          }
        ]
      })
    });
    if (!isSuper && authorizedSlugs.length === 0) {
      await apiRequest('/api/wallets', {
        method: 'POST',
        body: JSON.stringify({
          username: `__acl_${cleanHandle}`,
          balance: 0,
          transactions: [
            {
              type: 'tenant_acl',
              slugs: [],
              adminSlugs: [],
              accountStatus: 'active',
              updatedAt: new Date().toISOString()
            }
          ]
        })
      });
    }
  } catch (_) {}

  let linkResult = null;
  if (!isSuper && authorizedSlugs.length > 0 && adminUser) {
    for (const slug of authorizedSlugs) {
      linkResult = await setUserTenantLink(cleanUser, slug, true, {
        adminUser,
        currentLinked: authorizedSlugs,
        currentAdmin: []
      });
    }
  }

  return {
    success: true,
    user: accounts[userKey],
    linkedTenants: authorizedSlugs,
    cloudSynced: linkResult ? linkResult.cloudSynced : true
  };
}

export async function registerManagedUserAccount({
  username,
  email,
  password,
  targetSlugs = [],
  restrictedUnitSlug = null,
  adminUser = getCurrentSessionUser()
}) {
  if (!hasAnyAdminAccess(adminUser)) {
    return { success: false, message: 'Apenas Super Admin ou Admin da Base pode criar logins.' };
  }

  const isSuper = hasSuperAdminAccess(adminUser);
  const rawSlugs = Array.isArray(targetSlugs) ? targetSlugs.filter(Boolean) : [];

  if (!isSuper) {
    if (restrictedUnitSlug) {
      if (!canManageTenantUsers(restrictedUnitSlug, adminUser)) {
        return { success: false, message: 'Você não tem permissão para criar usuários nesta base.' };
      }
      const hasOtherUnit = rawSlugs.some((s) => s !== restrictedUnitSlug);
      if (rawSlugs.length === 0 || hasOtherUnit) {
        return {
          success: false,
          message: `Você só pode criar usuários exclusivamente para a base ${TENANT_UNITS[restrictedUnitSlug]?.name || restrictedUnitSlug}.`
        };
      }
    } else {
      if (rawSlugs.length === 0) {
        return { success: false, message: 'Selecione a base que você administra para criar o usuário.' };
      }
      const unauthorized = rawSlugs.find((s) => !canManageTenantUsers(s, adminUser));
      if (unauthorized) {
        return {
          success: false,
          message: `Sem permissão para criar usuários na base ${TENANT_UNITS[unauthorized]?.name || unauthorized}.`
        };
      }
    }
  }

  const cleanSlugs = isSuper
    ? rawSlugs.filter((s) => Boolean(TENANT_UNITS[s]) && !TENANT_UNITS[s].requiresSuperAdmin)
    : rawSlugs.filter((s) => canManageTenantUsers(s, adminUser));

  if (!isSuper && cleanSlugs.length === 0) {
    return { success: false, message: 'Selecione uma base que você administra para vincular o login.' };
  }

  const cleanHandle = getCleanHandleLocal(username);
  const cleanUser = cleanHandle ? `@${cleanHandle}` : '';
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanHandle || isSuperAdmin(cleanHandle)) {
    return { success: false, message: 'Nome de usuário inválido ou reservado.' };
  }

  // Impede sobrescrever contas já existentes no navegador ou na nuvem
  try {
    const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
    const existsLocal = Object.values(accounts).some((acc) => {
      if (!acc) return false;
      const h = getCleanHandleLocal(acc.username || '');
      const e = String(acc.email || '').trim().toLowerCase();
      return (h && h === cleanHandle) || (cleanEmail && e && e === cleanEmail);
    });
    if (existsLocal) {
      return {
        success: false,
        message: 'Este usuário ou e-mail já está cadastrado no sistema. Escolha outro login para criar nesta base.'
      };
    }
  } catch (_) {}

  try {
    const existingRemoteProfile = await apiRequest(`/api/profiles/${encodeURIComponent(cleanUser)}`);
    if (existingRemoteProfile && (existingRemoteProfile.username || existingRemoteProfile.usuario || existingRemoteProfile.id)) {
      return {
        success: false,
        message: `O login @${cleanHandle} já existe no sistema. Escolha outro @usuario para criar nesta base.`
      };
    }
  } catch (_) {}

  try {
    const existingAuthWallet = await apiRequest(`/api/wallets/${encodeURIComponent(`__auth_${cleanHandle}`)}`);
    if (existingAuthWallet && Array.isArray(existingAuthWallet.transactions) && existingAuthWallet.transactions.length > 0) {
      return {
        success: false,
        message: `O login @${cleanHandle} já existe no sistema. Escolha outro @usuario para criar nesta base.`
      };
    }
  } catch (_) {}

  return registerUserAccount({
    username,
    email,
    password,
    initialSlugs: cleanSlugs,
    adminUser
  });
}

/**
 * Busca os detalhes do perfil de um usuário cadastrado
 * @param {string} username Username com ou sem @
 */
export async function getUserProfile(username) {
  if (!username) return null;
  const clean = username.startsWith('@') ? username : `@${username}`;
  const cleanLower = clean.toLowerCase();
  const cleanNoAt = cleanLower.replace(/^@/, '');

  const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
  
  const foundKey = Object.keys(accounts).find(k => {
    const acc = accounts[k];
    const accUser = (acc.username || '').toLowerCase();
    const accUserNoAt = accUser.replace(/^@/, '');
    return accUser === cleanLower || accUserNoAt === cleanNoAt;
  });

  let profile = foundKey ? { ...accounts[foundKey] } : null;

  // Fallback adicional: puxa avatar/banner da sessão ativa caso exista no navegador
  try {
    const activeSession = JSON.parse(sessionStorage.getItem('lexcine_user') || localStorage.getItem('lexcine_user') || '{}');
    const sessionUser = (activeSession.username || '').toLowerCase().replace(/^@/, '');
    if (sessionUser && sessionUser === cleanNoAt) {
      profile = {
        ...(profile || {}),
        avatarUrl: profile?.avatarUrl || activeSession.avatarUrl || '',
        bannerUrl: profile?.bannerUrl || activeSession.bannerUrl || ''
      };
    }
  } catch (_) {}

  try {
    const data = await apiRequest(`/api/profiles/${encodeURIComponent(clean)}`);
    if (data) {
      // Só sobrescreve com campos realmente preenchidos do MySQL (nunca apaga foto local com null)
      const cleanRemote = {};
      Object.entries(data).forEach(([k, v]) => {
        if (v !== null && v !== undefined && v !== '') {
          cleanRemote[k] = v;
        }
      });
      profile = { ...(profile || {}), ...cleanRemote };

      // Se havia foto/capa salva localmente e o novo MySQL ainda estava sem ela, sincroniza para a nuvem
      const localAvatar = profile.avatarUrl || profile.avatar_url || '';
      const localBanner = profile.bannerUrl || profile.banner_url || '';
      if ((localAvatar && !data.avatar_url) || (localBanner && !data.banner_url)) {
        apiRequest('/api/profiles', {
          method: 'POST',
          body: JSON.stringify({
            username: clean,
            display_name: profile.displayName || profile.display_name || clean.replace('@', ''),
            avatar_url: localAvatar || null,
            banner_url: localBanner || null,
            bio: profile.bio || null
          })
        }).catch(() => {});
      }
    }
  } catch (err) {}

  return profile;
}

/**
 * Atualiza as informações de perfil de um usuário (Foto, Idade, Biografia, Filmes Favoritos, Redes Sociais)
 * @param {string} username 
 * @param {object} profileData 
 */
export async function updateUserProfile(username, profileData = {}) {
  if (!username) return { success: false, message: 'Usuário inválido.' };
  const clean = username.startsWith('@') ? username : `@${username}`;
  const userKey = clean.toLowerCase();

  const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
  if (!accounts[userKey]) {
    accounts[userKey] = {
      username: clean,
      created_at: new Date().toISOString()
    };
  }

  accounts[userKey] = {
    ...accounts[userKey],
    displayName: profileData.displayName ?? accounts[userKey].displayName ?? profileData.name ?? clean.replace('@', ''),
    name: profileData.displayName ?? accounts[userKey].name ?? clean.replace('@', ''),
    age: profileData.age !== undefined && profileData.age !== '' ? profileData.age : (accounts[userKey].age ?? null),
    bio: profileData.bio !== undefined ? profileData.bio : (accounts[userKey].bio ?? ''),
    favoriteMovies: profileData.favoriteMovies !== undefined ? profileData.favoriteMovies : (accounts[userKey].favoriteMovies ?? accounts[userKey].favoriteMovie ?? ''),
    favoriteMovie: profileData.favoriteMovies !== undefined ? profileData.favoriteMovies : (accounts[userKey].favoriteMovie ?? ''),
    avatarUrl: profileData.avatarUrl !== undefined ? profileData.avatarUrl : (accounts[userKey].avatarUrl ?? ''),
    bannerUrl: profileData.bannerUrl !== undefined ? profileData.bannerUrl : (accounts[userKey].bannerUrl ?? ''),
    favoriteGenres: profileData.favoriteGenres !== undefined ? profileData.favoriteGenres : (accounts[userKey].favoriteGenres ?? []),
    letterboxd: profileData.letterboxd !== undefined ? profileData.letterboxd : (accounts[userKey].letterboxd ?? ''),
    instagram: profileData.instagram !== undefined ? profileData.instagram : (accounts[userKey].instagram ?? ''),
    twitter: profileData.twitter !== undefined ? profileData.twitter : (accounts[userKey].twitter ?? ''),
    youtube: profileData.youtube !== undefined ? profileData.youtube : (accounts[userKey].youtube ?? ''),
    updated_at: new Date().toISOString()
  };

  localStorage.setItem('lexcine_users_db', JSON.stringify(accounts));

  // Sincroniza sessão ativa do usuário se for o usuário logado
  try {
    const activeUser = JSON.parse(localStorage.getItem('lexcine_user') || '{}');
    if (activeUser && (activeUser.username?.toLowerCase() === userKey || activeUser.email?.toLowerCase() === userKey)) {
      const updatedActive = {
        ...activeUser,
        displayName: accounts[userKey].displayName,
        age: accounts[userKey].age,
        bio: accounts[userKey].bio,
        favoriteMovies: accounts[userKey].favoriteMovies,
        avatarUrl: accounts[userKey].avatarUrl,
        bannerUrl: accounts[userKey].bannerUrl
      };
      localStorage.setItem('lexcine_user', JSON.stringify(updatedActive));
    }
  } catch (e) {}

  try {
    await apiRequest('/api/profiles', {
      method: 'POST',
      body: JSON.stringify({
        username: clean,
        display_name: accounts[userKey].displayName,
        age: accounts[userKey].age ? parseInt(accounts[userKey].age, 10) : null,
        bio: accounts[userKey].bio,
        favorite_movies: accounts[userKey].favoriteMovies,
        avatar_url: accounts[userKey].avatarUrl,
        banner_url: accounts[userKey].bannerUrl
      })
    });
  } catch (err) {
    console.warn('[API MySQL fallback] Perfil atualizado no LocalStorage:', err.message);
  }

  return { success: true, user: accounts[userKey] };
}


/**
 * Valida se a senha digitada corresponde à senha da conta cadastrada
 */
export function verifyUserAuthentication(identifier, inputPassword) {
  if (!identifier || !inputPassword) {
    return { success: false, message: 'Informe o usuário e a senha.' };
  }

  const cleanInput = identifier.trim().toLowerCase();
  const cleanNoAt = cleanInput.replace(/^@/, '');

  // 1. Validação de Super Admin
  if (isSuperAdmin(cleanInput)) {
    if (validateSuperAdminPassword(inputPassword)) {
      return {
        success: true,
        user: {
          username: cleanInput.startsWith('@') ? cleanInput : `@${cleanInput}`,
          email: cleanInput.includes('@') ? cleanInput : 'flaviohub7@gmail.com',
          role: 'super_admin',
          isSuperAdmin: true
        }
      };
    } else {
      return { success: false, message: 'Senha de Super Admin incorreta!' };
    }
  }

  // 2. Validação de Contas de Usuários normais
  const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
  
  const foundUserKey = Object.keys(accounts).find(key => {
    const acc = accounts[key];
    const accUser = acc.username.toLowerCase();
    const accUserNoAt = accUser.replace(/^@/, '');
    const accEmail = (acc.email || '').toLowerCase();
    return accUser === cleanInput || accUserNoAt === cleanNoAt || (accEmail && accEmail === cleanInput);
  });

  if (foundUserKey) {
    const account = accounts[foundUserKey];
    const localStatus = getLocalUserStatusMap()[getCleanHandleLocal(account.username || foundUserKey)];
    if (localStatus === 'inactive') {
      return { success: false, message: 'Esta conta foi inativada pelo Super Admin.' };
    }
    if (localStatus === 'deleted') {
      return { success: false, message: 'Esta conta foi excluída pelo Super Admin.' };
    }
    if (account.password !== inputPassword) {
      return { success: false, message: 'Senha incorreta! Digite a senha cadastrada para esta conta.' };
    }
    return { success: true, user: account };
  }

  // Se a conta não existe localmente, retorna falha (verifyUserAuthenticationAsync faz checagem em nuvem)
  return { 
    success: false, 
    message: 'Conta não encontrada. Por favor, cadastre seu e-mail e senha na aba "Criar Conta".' 
  };
}

export async function verifyUserAuthenticationAsync(identifier, inputPassword) {
  const localCheck = verifyUserAuthentication(identifier, inputPassword);
  if (localCheck.message && (localCheck.message.includes('inativada') || localCheck.message.includes('excluída'))) {
    return localCheck;
  }

  const cleanInput = String(identifier || '').trim().toLowerCase();
  const cleanNoAt = cleanInput.replace(/^@/, '');

  const checkRemoteStatus = async (handleToCheck) => {
    const h = getCleanHandleLocal(handleToCheck);
    if (!h || isSuperAdmin(h)) return null;
    try {
      const aclWallet = await apiRequest(`/api/wallets/${encodeURIComponent(`__acl_${h}`)}`);
      const rec = parseAclWalletRecord(aclWallet);
      if (rec?.accountStatus === 'inactive') {
        return { success: false, message: 'Esta conta foi inativada pelo Super Admin.' };
      }
      if (rec?.accountStatus === 'deleted') {
        return { success: false, message: 'Esta conta foi excluída pelo Super Admin.' };
      }
    } catch (_) {}
    try {
      const prof = await apiRequest(`/api/profiles/${encodeURIComponent(`@${h}`)}`);
      if (prof && prof.status === 'inactive') {
        return { success: false, message: 'Esta conta foi inativada pelo Super Admin.' };
      }
    } catch (_) {}
    return null;
  };

  if (localCheck.success) {
    const checkHandle = getCleanHandleLocal(localCheck.user?.username || cleanNoAt);
    try {
      const authWallet = await apiRequest(`/api/wallets/${encodeURIComponent(`__auth_${checkHandle}`)}`);
      let txs = authWallet?.transactions ?? authWallet?.transacoes ?? [];
      if (typeof txs === 'string') {
        try { txs = JSON.parse(txs); } catch (_) { txs = []; }
      }
      const entry = Array.isArray(txs) ? txs.find((t) => t && t.type === 'user_auth' && t.passwordHash) : null;
      if (entry) {
        const inputHash = await hashPasswordForCloud(inputPassword);
        if (entry.passwordHash !== inputHash) {
          return {
            success: false,
            message: localCheck.user?.role === 'super_admin'
              ? 'Senha de Super Admin incorreta!'
              : 'Senha incorreta! Digite a senha atualizada desta conta.'
          };
        }
      }
    } catch (_) {}

    if (localCheck.user?.role === 'super_admin') {
      return localCheck;
    }
    const blocked = await checkRemoteStatus(checkHandle);
    if (blocked) return blocked;
    return localCheck;
  }

  if (!identifier || !inputPassword) return localCheck;

  // Busca na nuvem para logins criados pelo Admin, em outro aparelho ou após redefinição de senha
  const inputHash = await hashPasswordForCloud(inputPassword);

  const tryHandleAuth = async (candidateHandle) => {
    const h = getCleanHandleLocal(candidateHandle);
    if (!h) return null;
    if (!isSuperAdmin(h)) {
      const blocked = await checkRemoteStatus(h);
      if (blocked) return blocked;
    }
    try {
      const authWallet = await apiRequest(`/api/wallets/${encodeURIComponent(`__auth_${h}`)}`);
      let txs = authWallet?.transactions ?? authWallet?.transacoes ?? [];
      if (typeof txs === 'string') {
        try { txs = JSON.parse(txs); } catch (_) { txs = []; }
      }
      const entry = Array.isArray(txs) ? txs.find((t) => t && t.type === 'user_auth') : null;
      if (!entry) return null;
      if (entry.accountStatus === 'deleted') {
        return { success: false, message: 'Esta conta foi excluída pelo Super Admin.' };
      }
      if (entry.accountStatus === 'inactive') {
        return { success: false, message: 'Esta conta foi inativada pelo Super Admin.' };
      }
      if (entry.passwordHash !== inputHash) {
        return { success: false, message: 'Senha incorreta! Digite a senha cadastrada para esta conta.' };
      }
      // Sincroniza nova senha no cache local do navegador
      try {
        const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
        const userKey = (entry.username || `@${h}`).toLowerCase();
        if (accounts[userKey]) {
          accounts[userKey].password = inputPassword;
          localStorage.setItem('lexcine_users_db', JSON.stringify(accounts));
        }
      } catch (_) {}
      const entryIsSuper = isSuperAdmin(h);
      return {
        success: true,
        user: {
          username: entry.username || `@${h}`,
          email: entry.email || '',
          role: entryIsSuper ? 'super_admin' : 'user',
          isSuperAdmin: entryIsSuper
        }
      };
    } catch (_) {
      return null;
    }
  };

  if (!cleanInput.includes('@') || cleanInput.startsWith('@')) {
    const direct = await tryHandleAuth(cleanNoAt);
    if (direct) return direct;
  }

  try {
    const allProfiles = await apiRequest('/api/profiles');
    if (Array.isArray(allProfiles)) {
      const match = allProfiles.find((p) => {
        const u = getCleanHandleLocal(p.username || p.usuario || '');
        const em = String(p.email || '').trim().toLowerCase();
        return u === cleanNoAt || (em && em === cleanInput);
      });
      if (match) {
        const remoteRes = await tryHandleAuth(match.username || match.usuario);
        if (remoteRes) return remoteRes;
      }
    }
  } catch (_) {}

  return localCheck;
}

function maskEmailLocal(email) {
  const clean = String(email || '').trim();
  const [local, domain] = clean.split('@');
  if (!local || !domain) return clean;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

async function hashResetCodeLocal(handle, code) {
  const raw = `devcine_reset:${String(handle).toLowerCase()}:${String(code).trim()}`;
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (_) {}
  return btoa(unescape(encodeURIComponent(raw)));
}

function generateSixDigitCode() {
  try {
    if (globalThis.crypto?.getRandomValues) {
      const arr = new Uint32Array(1);
      globalThis.crypto.getRandomValues(arr);
      return String(100000 + (arr[0] % 900000));
    }
  } catch (_) {}
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function resolveAccountForPasswordReset(identifier) {
  const raw = String(identifier || '').trim().toLowerCase();
  const cleanNoAt = raw.replace(/^@/, '');
  if (!raw) return null;

  // 1. Tenta contas locais
  try {
    const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
    const foundKey = Object.keys(accounts).find((k) => {
      const acc = accounts[k];
      if (!acc) return false;
      const u = getCleanHandleLocal(acc.username || '');
      const em = String(acc.email || '').trim().toLowerCase();
      return u === cleanNoAt || (em && em === raw);
    });
    if (foundKey) {
      const acc = accounts[foundKey];
      return {
        handle: getCleanHandleLocal(acc.username || foundKey),
        username: acc.username.startsWith('@') ? acc.username : `@${acc.username}`,
        displayName: acc.displayName || acc.username,
        email: String(acc.email || '').trim()
      };
    }
  } catch (_) {}

  // 2. Tenta perfis remotos do MySQL
  try {
    const allProfiles = await apiRequest('/api/profiles');
    if (Array.isArray(allProfiles)) {
      const match = allProfiles.find((p) => {
        const u = getCleanHandleLocal(p.username || p.usuario || '');
        const em = String(p.email || '').trim().toLowerCase();
        return u === cleanNoAt || (em && em === raw);
      });
      if (match) {
        const h = getCleanHandleLocal(match.username || match.usuario);
        let email = String(match.email || '').trim();
        if (!email) {
          try {
            const authW = await apiRequest(`/api/wallets/${encodeURIComponent(`__auth_${h}`)}`);
            const txs = Array.isArray(authW?.transactions) ? authW.transactions : [];
            const entry = txs.find((t) => t && t.type === 'user_auth' && t.email);
            if (entry) email = String(entry.email).trim();
          } catch (_) {}
        }
        return {
          handle: h,
          username: `@${h}`,
          displayName: match.display_name || match.nome_exibicao || `@${h}`,
          email
        };
      }
    }
  } catch (_) {}

  // 3. Fallback Super Admin principal
  if (cleanNoAt === 'flaviohub7' || raw === 'flaviohub7@gmail.com') {
    return {
      handle: 'flaviohub7',
      username: '@flaviohub7',
      displayName: 'Flávio (Super Admin)',
      email: 'flaviohub7@gmail.com'
    };
  }
  return null;
}

async function sendViaEmailJsIfConfigured({ toEmail, displayName, username, code }) {
  const serviceId = String(import.meta?.env?.VITE_EMAILJS_SERVICE_ID || '').trim();
  const templateId = String(import.meta?.env?.VITE_EMAILJS_TEMPLATE_ID || '').trim();
  const publicKey = String(import.meta?.env?.VITE_EMAILJS_PUBLIC_KEY || '').trim();
  if (!serviceId || !templateId || !publicKey) {
    return { sent: false, notConfigured: true };
  }
  const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: {
        to_email: toEmail,
        email: toEmail,
        to_name: displayName || username,
        username,
        code,
        reset_code: code,
        app_name: 'DevCine',
        expires_minutes: '15'
      }
    })
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(errText || `Falha no envio EmailJS (${resp.status})`);
  }
  return { sent: true, provider: 'emailjs' };
}

/**
 * Solicita código de confirmação de 6 dígitos para redefinir senha no e-mail de cadastro
 */
export async function requestPasswordResetCode(identifier, targetEmail = '') {
  const cleanId = String(identifier || '').trim();
  const cleanTargetEmail = String(targetEmail || '').trim().toLowerCase();
  const effectiveLookup = cleanId || cleanTargetEmail;
  if (!effectiveLookup) {
    return { success: false, message: 'Informe seu nome de usuário ou o e-mail para receber o código.' };
  }
  if (cleanTargetEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTargetEmail)) {
    return { success: false, message: 'Digite um endereço de e-mail válido para receber o código.' };
  }

  // 1. Tenta rota dedicada do backend Node.js (SMTP / Resend)
  let backendResp = null;
  let backendUnavailable = false;
  try {
    backendResp = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier: effectiveLookup, email: cleanTargetEmail })
    });
    if (backendResp && backendResp.success && backendResp.emailSent) {
      return {
        success: true,
        emailSent: true,
        provider: backendResp.provider || 'smtp',
        targetEmail: cleanTargetEmail || '',
        maskedEmail: backendResp.maskedEmail,
        username: backendResp.username,
        expiresInMinutes: backendResp.expiresInMinutes || 15
      };
    }
  } catch (err) {
    const msg = String(err?.message || '');
    // Se a rota retornar erro HTTP (ex: 400/404 sem e-mail no banco), faz fallback local/simulado quando um e-mail destino foi informado
    if (!cleanTargetEmail && !msg.includes('404') && !msg.includes('Cannot POST') && !msg.includes('Failed to fetch')) {
      return { success: false, message: msg || 'Não foi possível solicitar o código.' };
    }
    backendUnavailable = true;
  }

  // 2. Resolve conta e usa o e-mail de destino informado pelo usuário (ou o e-mail cadastrado)
  let account = await resolveAccountForPasswordReset(cleanId || cleanTargetEmail);
  if (!account && cleanTargetEmail) {
    account = await resolveAccountForPasswordReset(cleanTargetEmail);
  }
  if (!account) {
    return { success: false, message: 'Nenhuma conta encontrada com este usuário ou e-mail.' };
  }

  const deliveryEmail = cleanTargetEmail || String(account.email || '').trim();
  if (!deliveryEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(deliveryEmail)) {
    return { success: false, message: 'Informe um e-mail válido onde deseja receber o código.' };
  }

  const code = generateSixDigitCode();
  const codeHash = await hashResetCodeLocal(account.handle, code);
  const expiresAt = Date.now() + 15 * 60 * 1000;
  const resetPayload = [
    {
      type: 'password_reset',
      handle: account.handle,
      email: deliveryEmail,
      codeHash,
      expiresAt,
      createdAt: new Date().toISOString()
    }
  ];

  // Tenta enviar por EmailJS (caso configurado no .env do frontend)
  let emailjsResult = { sent: false, notConfigured: true };
  try {
    emailjsResult = await sendViaEmailJsIfConfigured({
      toEmail: deliveryEmail,
      displayName: account.displayName,
      username: account.username,
      code
    });
  } catch (ejErr) {
    return { success: false, message: `Erro ao enviar e-mail de confirmação: ${ejErr.message}` };
  }

  // Persiste token se o EmailJS enviou OU no fluxo simulado/fallback
  if (emailjsResult.sent || backendUnavailable || backendResp?.smtpNotConfigured || cleanTargetEmail) {
    try {
      localStorage.setItem(`devcine_reset_${account.handle}`, JSON.stringify(resetPayload[0]));
    } catch (_) {}
    try {
      await apiRequest('/api/wallets', {
        method: 'POST',
        body: JSON.stringify({
          username: `__reset_${account.handle}`,
          balance: 0,
          transactions: resetPayload
        })
      });
    } catch (_) {}
  }

  if (emailjsResult.sent) {
    return {
      success: true,
      emailSent: true,
      provider: 'emailjs',
      targetEmail: deliveryEmail,
      maskedEmail: maskEmailLocal(deliveryEmail),
      username: account.username,
      expiresInMinutes: 15
    };
  }

  return {
    success: true,
    emailSent: true,
    isDemoMode: true,
    demoCode: code,
    provider: 'simulated',
    targetEmail: deliveryEmail,
    maskedEmail: maskEmailLocal(deliveryEmail),
    username: account.username,
    expiresInMinutes: 15
  };
}

async function validateLocalResetCode(cleanId, cleanCode) {
  const account = await resolveAccountForPasswordReset(cleanId);
  if (!account) {
    return { valid: false, message: 'Conta não encontrada.' };
  }

  let resetEntry = null;
  try {
    const remoteReset = await apiRequest(`/api/wallets/${encodeURIComponent(`__reset_${account.handle}`)}`);
    let txs = remoteReset?.transactions ?? remoteReset?.transacoes ?? [];
    if (typeof txs === 'string') {
      try { txs = JSON.parse(txs); } catch (_) { txs = []; }
    }
    resetEntry = Array.isArray(txs) ? txs.find((t) => t && t.type === 'password_reset') : null;
  } catch (_) {}

  if (!resetEntry) {
    try {
      resetEntry = JSON.parse(localStorage.getItem(`devcine_reset_${account.handle}`) || 'null');
    } catch (_) {}
  }

  if (!resetEntry) {
    return { valid: false, message: 'Nenhum código ativo encontrado. Solicite um novo código.' };
  }
  if (Date.now() > Number(resetEntry.expiresAt || 0)) {
    return { valid: false, message: 'O código expirou. Solicite um novo código de confirmação.' };
  }

  const expectedHash = await hashResetCodeLocal(account.handle, cleanCode);
  if (resetEntry.codeHash !== expectedHash) {
    return { valid: false, message: 'Código de confirmação incorreto.' };
  }

  return { valid: true, account };
}

/**
 * Valida o código de 6 dígitos antes de liberar os campos de nova senha
 */
export async function verifyPasswordResetCode({ identifier, code }) {
  const cleanId = String(identifier || '').trim();
  const cleanCode = String(code || '').replace(/\D/g, '').trim();
  if (!cleanId || cleanCode.length !== 6) {
    return { success: false, message: 'Digite o código numérico de 6 dígitos.' };
  }

  try {
    const res = await apiRequest('/api/auth/verify-reset-code', {
      method: 'POST',
      body: JSON.stringify({ identifier: cleanId, code: cleanCode })
    });
    if (res && res.success) {
      return { success: true, username: res.username || cleanId };
    }
  } catch (err) {
    const msg = String(err?.message || '');
    if (!msg.includes('404') && !msg.includes('Cannot POST') && !msg.includes('Failed to fetch')) {
      return { success: false, message: msg || 'Código de confirmação incorreto.' };
    }
  }

  const localCheck = await validateLocalResetCode(cleanId, cleanCode);
  if (!localCheck.valid) {
    return { success: false, message: localCheck.message };
  }
  return { success: true, username: localCheck.account.username };
}

/**
 * Confirma o código de 6 dígitos recebido no e-mail e atualiza a senha da conta
 */
export async function confirmPasswordResetCode({ identifier, code, newPassword }) {
  const cleanId = String(identifier || '').trim();
  const cleanCode = String(code || '').trim();
  const passwordStr = String(newPassword || '');

  if (!cleanId || !cleanCode) {
    return { success: false, message: 'Informe sua conta e o código de 6 dígitos.' };
  }
  if (passwordStr.length < 6) {
    return { success: false, message: 'A nova senha deve ter no mínimo 6 caracteres.' };
  }

  // 1. Tenta rota dedicada do backend Node.js
  try {
    const res = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ identifier: cleanId, code: cleanCode, newPassword: passwordStr })
    });
    if (res && res.success) {
      const cleanHandle = getCleanHandleLocal(res.username || cleanId);
      try {
        const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
        const userKey = `@${cleanHandle}`.toLowerCase();
        if (accounts[userKey]) {
          accounts[userKey].password = passwordStr;
          localStorage.setItem('lexcine_users_db', JSON.stringify(accounts));
        }
        localStorage.removeItem(`devcine_reset_${cleanHandle}`);
      } catch (_) {}
      return {
        success: true,
        username: res.username || `@${cleanHandle}`,
        message: 'Senha redefinida com sucesso! Você já pode entrar com sua nova senha.'
      };
    }
  } catch (err) {
    const msg = String(err?.message || '');
    if (!msg.includes('404') && !msg.includes('Cannot POST') && !msg.includes('Failed to fetch')) {
      return { success: false, message: msg || 'Código inválido ou expirado.' };
    }
  }

  // 2. Fallback usando __reset_<handle> (MySQL + localStorage) e atualização em /api/profiles + __auth_<handle>
  const localCheck = await validateLocalResetCode(cleanId, cleanCode);
  if (!localCheck.valid) {
    return { success: false, message: localCheck.message };
  }
  const { account } = localCheck;

  const nextPasswordHash = await hashPasswordForCloud(passwordStr);

  // Atualiza cache local
  try {
    const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
    const userKey = account.username.toLowerCase();
    accounts[userKey] = {
      ...(accounts[userKey] || { username: account.username, email: account.email, role: isSuperAdmin(account.handle) ? 'super_admin' : 'user' }),
      password: passwordStr
    };
    localStorage.setItem('lexcine_users_db', JSON.stringify(accounts));
    localStorage.removeItem(`devcine_reset_${account.handle}`);
  } catch (_) {}

  // Atualiza senha no MySQL (/api/profiles + __auth_<handle>) e invalida token
  try {
    await apiRequest('/api/profiles', {
      method: 'POST',
      body: JSON.stringify({
        username: account.username,
        email: account.email,
        password_hash: nextPasswordHash
      })
    });
  } catch (_) {}

  try {
    await apiRequest('/api/wallets', {
      method: 'POST',
      body: JSON.stringify({
        username: `__auth_${account.handle}`,
        balance: 0,
        transactions: [
          {
            type: 'user_auth',
            username: account.username,
            email: account.email,
            passwordHash: nextPasswordHash,
            accountStatus: 'active',
            updatedAt: new Date().toISOString()
          }
        ]
      })
    });
    await apiRequest('/api/wallets', {
      method: 'POST',
      body: JSON.stringify({
        username: `__reset_${account.handle}`,
        balance: 0,
        transactions: []
      })
    });
  } catch (_) {}

  return {
    success: true,
    username: account.username,
    message: 'Senha redefinida com sucesso! Você já pode entrar com sua nova senha.'
  };
}

/**
 * Permite ao Super Admin (ou Admin de base para usuários da própria base) redefinir a senha de um usuário
 */
export async function adminResetUserPassword(targetUsername, newPassword, { adminUser = getCurrentSessionUser(), restrictedUnitSlug = null, email = '' } = {}) {
  const isSuper = hasSuperAdminAccess(adminUser);
  const canUnitAdmin = restrictedUnitSlug && hasBaseAdminAccess(restrictedUnitSlug, adminUser);
  if (!isSuper && !canUnitAdmin) {
    return { success: false, message: 'Permissão negada para redefinir senha de usuários.' };
  }

  const cleanHandle = getCleanHandleLocal(targetUsername);
  if (!cleanHandle) {
    return { success: false, message: 'Usuário inválido.' };
  }
  if (!isSuper && isSuperAdmin(cleanHandle)) {
    return { success: false, message: 'Admin regional não pode alterar a senha de um Super Admin.' };
  }

  const passwordStr = String(newPassword || '');
  if (passwordStr.length < 6) {
    return { success: false, message: 'A nova senha deve ter no mínimo 6 caracteres.' };
  }

  let backendSynced = false;
  try {
    const res = await apiRequest(`/api/admin/users/${encodeURIComponent(`@${cleanHandle}`)}/reset-password`, {
      method: 'POST',
      headers: {
        ...(adminUser?.username ? { 'X-User-Handle': adminUser.username } : {}),
        ...(restrictedUnitSlug ? { 'X-Tenant-ID': restrictedUnitSlug } : {})
      },
      body: JSON.stringify({ newPassword: passwordStr })
    });
    if (res && res.success) {
      backendSynced = true;
    }
  } catch (err) {
    const msg = String(err?.message || '');
    if (msg.includes('403')) {
      return { success: false, message: msg || 'Permissão negada no servidor.' };
    }
  }

  const nextPasswordHash = await hashPasswordForCloud(passwordStr);
  const userHandle = `@${cleanHandle}`;

  // Atualiza cache local (lexcine_users_db)
  let resolvedEmail = String(email || '').trim();
  try {
    const accounts = JSON.parse(localStorage.getItem('lexcine_users_db') || '{}');
    const userKey = userHandle.toLowerCase();
    resolvedEmail = resolvedEmail || accounts[userKey]?.email || '';
    accounts[userKey] = {
      ...(accounts[userKey] || { username: userHandle, email: resolvedEmail, role: isSuperAdmin(cleanHandle) ? 'super_admin' : 'user' }),
      password: passwordStr
    };
    localStorage.setItem('lexcine_users_db', JSON.stringify(accounts));
  } catch (_) {}

  // Garante persistência na nuvem (__auth_<handle> + /api/profiles) caso a rota dedicada ainda não esteja no servidor
  let cloudWalletSynced = backendSynced;
  try {
    await apiRequest('/api/profiles', {
      method: 'POST',
      body: JSON.stringify({
        username: userHandle,
        email: resolvedEmail,
        password_hash: nextPasswordHash
      })
    });
  } catch (_) {}

  try {
    await apiRequest('/api/wallets', {
      method: 'POST',
      body: JSON.stringify({
        username: `__auth_${cleanHandle}`,
        balance: 0,
        transactions: [
          {
            type: 'user_auth',
            username: userHandle,
            email: resolvedEmail,
            passwordHash: nextPasswordHash,
            accountStatus: 'active',
            updatedAt: new Date().toISOString(),
            resetByAdmin: adminUser?.username || '@superadmin'
          }
        ]
      })
    });
    cloudWalletSynced = true;
  } catch (_) {}

  return {
    success: true,
    cloudSynced: cloudWalletSynced,
    username: userHandle,
    message: `Senha de ${userHandle} redefinida com sucesso!`
  };
}

/* ==========================================================================
   MÓDULO 1: PERFIS DE USUÁRIOS (User Profiles)
   ========================================================================== */

/**
 * Cria ou atualiza o perfil de um usuário
 */
export async function upsertUserProfile(profile) {
  if (!profile || !profile.username) return null;

  const payload = {
    username: profile.username,
    display_name: profile.name || profile.displayName || profile.username,
    email: profile.email || '',
    avatar_url: profile.avatar || profile.avatar_url || '',
    bio: profile.bio || '',
    role: isSuperAdmin(profile.username) ? 'super_admin' : (profile.role || 'user')
  };

  try {
    const data = await apiRequest('/api/profiles', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return data;
  } catch (err) {
    console.warn("[API MySQL fallback] Salvando perfil localmente:", err.message);
    localStorage.setItem('lexcine_user', JSON.stringify(profile));
    return profile;
  }
}

/**
 * Busca todos os usuários do sistema
 */
export async function getAllUserProfiles() {
  try {
    const data = await apiRequest('/api/profiles');
    return data || [];
  } catch (err) {
    console.warn("[API MySQL fallback] Erro ao buscar todos os perfis:", err.message);
    return [];
  }
}

/* ==========================================================================
   MÓDULO 2: AVALIAÇÕES E CRÍTICAS (User Reviews & Ratings)
   ========================================================================== */

/**
 * Busca todas as avaliações de um determinado filme ou série
 */
export async function getMovieReviews(movieId) {
  try {
    const data = await apiRequest(`/api/reviews?movieId=${encodeURIComponent(String(movieId))}`);
    return data || [];
  } catch (err) {
    console.warn(`[API MySQL fallback] Buscando reviews locais para filme ${movieId}:`, err.message);
    const all = JSON.parse(localStorage.getItem('lexcine_reviews') || '{}');
    return all[movieId] || [];
  }
}

/**
 * Busca todas as avaliações escritas por um usuário específico
 */
export async function getUserReviews(username) {
  try {
    const data = await apiRequest(`/api/reviews?username=${encodeURIComponent(username)}`);
    return data || [];
  } catch (err) {
    console.warn(`[API MySQL fallback] Buscando reviews do usuário ${username}:`, err.message);
    const all = JSON.parse(localStorage.getItem('lexcine_reviews') || '{}');
    const userReviews = [];
    Object.values(all).forEach(movieRevList => {
      if (Array.isArray(movieRevList)) {
        movieRevList.forEach(rev => {
          if (rev.username === username || rev.user === username) userReviews.push(rev);
        });
      }
    });
    return userReviews;
  }
}

/**
 * Busca todas as avaliações do sistema (visão geral ou painel admin)
 */
export async function getAllReviews() {
  try {
    const data = await apiRequest('/api/reviews');
    return data || [];
  } catch (err) {
    console.warn("[API MySQL fallback] Buscando todas as reviews no localStorage:", err.message);
    const all = JSON.parse(localStorage.getItem('lexcine_reviews') || '{}');
    const list = [];
    Object.values(all).forEach(revs => {
      if (Array.isArray(revs)) list.push(...revs);
    });
    return list;
  }
}

/**
 * Salva uma nova avaliação de filme/série
 */
export async function saveReview({ username, movieId, rating, reviewText, movieTitle = '', moviePoster = '' }) {
  const reviewPayload = {
    username,
    movie_id: String(movieId),
    movie_title: movieTitle,
    movie_poster: moviePoster,
    rating: Number(rating),
    review_text: reviewText || ''
  };

  try {
    const data = await apiRequest('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(reviewPayload)
    });
    return data;
  } catch (err) {
    console.warn("[API MySQL fallback] Salvando review localmente:", err.message);
    const all = JSON.parse(localStorage.getItem('lexcine_reviews') || '{}');
    if (!all[movieId]) all[movieId] = [];
    const newLocalReview = {
      id: Date.now(),
      ...reviewPayload,
      created_at: new Date().toISOString()
    };
    all[movieId].unshift(newLocalReview);
    localStorage.setItem('lexcine_reviews', JSON.stringify(all));
    return newLocalReview;
  }
}

/**
 * Exclui uma avaliação por ID (Admin ou Autor)
 */
export async function deleteReview(reviewId) {
  try {
    await apiRequest(`/api/reviews/${encodeURIComponent(reviewId)}`, { method: 'DELETE' });
    return true;
  } catch (err) {
    console.warn(`[API MySQL fallback] Excluindo review local ${reviewId}:`, err.message);
    const all = JSON.parse(localStorage.getItem('lexcine_reviews') || '{}');
    let removed = false;
    Object.keys(all).forEach(mId => {
      all[mId] = all[mId].filter(r => {
        if (r.id == reviewId) {
          removed = true;
          return false;
        }
        return true;
      });
    });
    if (removed) localStorage.setItem('lexcine_reviews', JSON.stringify(all));
    return removed;
  }
}

export async function deleteReviewAsAdmin(reviewId) {
  return deleteReview(reviewId);
}

/* ==========================================================================
   MÓDULO 3: FAVORITOS E WATCHLIST (User Favorites)
   ========================================================================== */

/**
 * Obtém todos os favoritos de um usuário
 */
export async function getUserFavorites(username) {
  try {
    const data = await apiRequest(`/api/favorites/${encodeURIComponent(username)}`);
    return data || [];
  } catch (err) {
    console.warn(`[API MySQL fallback] Erro ao buscar favoritos de ${username}:`, err.message);
    return JSON.parse(localStorage.getItem('lexcine_favorites') || '[]');
  }
}

/**
 * Adiciona um item aos favoritos do usuário
 */
export async function addFavorite(username, movie) {
  const payload = {
    username,
    movie_id: String(movie.id),
    movie_title: movie.title || movie.name || '',
    movie_poster: movie.poster_path || movie.poster || '',
    media_type: movie.media_type || 'movie'
  };

  try {
    const data = await apiRequest('/api/favorites', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return data;
  } catch (err) {
    console.warn("[API MySQL fallback] Salvando favorito localmente:", err.message);
    const favs = JSON.parse(localStorage.getItem('lexcine_favorites') || '[]');
    if (!favs.some(f => String(f.id || f.movie_id) === String(movie.id))) {
      favs.push(movie);
      localStorage.setItem('lexcine_favorites', JSON.stringify(favs));
    }
    return movie;
  }
}

/**
 * Remove um item dos favoritos do usuário
 */
export async function removeFavorite(username, movieId) {
  try {
    await apiRequest(`/api/favorites/${encodeURIComponent(username)}/${encodeURIComponent(String(movieId))}`, {
      method: 'DELETE'
    });
    return true;
  } catch (err) {
    console.warn(`[API MySQL fallback] Removendo favorito local ${movieId}:`, err.message);
    let favs = JSON.parse(localStorage.getItem('lexcine_favorites') || '[]');
    favs = favs.filter(f => String(f.id || f.movie_id) !== String(movieId));
    localStorage.setItem('lexcine_favorites', JSON.stringify(favs));
    return true;
  }
}

/* ==========================================================================
   MÓDULO 4: CHAT DIRETO E COMUNIDADE (Chat Messages)
   ========================================================================== */

/**
 * Busca o histórico de conversa entre dois usuários
 */
export async function getChatMessages(user1, user2) {
  try {
    const data = await apiRequest(`/api/chat?user1=${encodeURIComponent(user1)}&user2=${encodeURIComponent(user2)}`);
    return data || [];
  } catch (err) {
    console.warn("[API MySQL fallback] Buscando mensagens de chat do localStorage:", err.message);
    const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages') || '{}');
    const chatKey = [user1, user2].sort().join('_');
    return allChats[chatKey] || [];
  }
}

/**
 * Envia uma nova mensagem no chat
 */
export async function sendChatMessage({ senderUsername, receiverUsername, message }) {
  const payload = {
    sender_username: senderUsername,
    receiver_username: receiverUsername,
    message: message
  };

  try {
    const data = await apiRequest('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return data;
  } catch (err) {
    console.warn("[API MySQL fallback] Enviando mensagem via localStorage:", err.message);
    const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages') || '{}');
    const chatKey = [senderUsername, receiverUsername].sort().join('_');
    if (!allChats[chatKey]) allChats[chatKey] = [];
    const newMsg = {
      id: Date.now(),
      ...payload,
      created_at: new Date().toISOString()
    };
    allChats[chatKey].push(newMsg);
    localStorage.setItem('lexcine_chat_messages', JSON.stringify(allChats));
    return newMsg;
  }
}

/**
 * Função Admin: Buscar todas as mensagens registradas no sistema
 */
export async function getAllSystemMessages() {
  try {
    const data = await apiRequest('/api/chat');
    return data || [];
  } catch (err) {
    console.warn("[API MySQL fallback] Erro ao carregar mensagens do sistema:", err.message);
    const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages') || '{}');
    const allMsgs = [];
    Object.values(allChats).forEach(chatList => {
      if (Array.isArray(chatList)) allMsgs.push(...chatList);
    });
    return allMsgs;
  }
}

/**
 * Função Admin: Excluir mensagem do chat pelo ID
 */
export async function deleteChatMessageAsAdmin(messageId) {
  try {
    await apiRequest(`/api/chat/${encodeURIComponent(messageId)}`, { method: 'DELETE' });
    return true;
  } catch (err) {
    console.warn(`[API MySQL fallback] Deletando mensagem de chat ${messageId}:`, err.message);
    const allChats = JSON.parse(localStorage.getItem('lexcine_chat_messages') || '{}');
    Object.keys(allChats).forEach(key => {
      allChats[key] = allChats[key].filter(m => m.id != messageId);
    });
    localStorage.setItem('lexcine_chat_messages', JSON.stringify(allChats));
    return true;
  }
}

/* ==========================================================================
   MÓDULO 5: POSTS E NOTÍCIAS DO BLOG (Blog Posts)
   ========================================================================== */

/**
 * Busca todas as publicações do blog
 */
export async function getBlogPosts() {
  try {
    const data = await apiRequest('/api/blog');
    return data || [];
  } catch (err) {
    console.warn("[API MySQL fallback] Carregando posts do blog via localStorage:", err.message);
    return JSON.parse(localStorage.getItem('lexcine_blog_posts') || '[]');
  }
}

/**
 * Cria um novo post no blog
 */
export async function createBlogPost(postData) {
  const payload = {
    title: postData.title,
    excerpt: postData.excerpt || '',
    content: postData.content,
    category: postData.category || 'Geral',
    author_username: postData.author_username || postData.author || '@admin',
    image_url: postData.image_url || postData.image || ''
  };

  try {
    const data = await apiRequest('/api/blog', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return data;
  } catch (err) {
    console.warn("[API MySQL fallback] Criando post do blog localmente:", err.message);
    const posts = JSON.parse(localStorage.getItem('lexcine_blog_posts') || '[]');
    const newPost = {
      id: Date.now(),
      ...payload,
      likes_count: 0,
      comments_count: 0,
      created_at: new Date().toISOString()
    };
    posts.unshift(newPost);
    localStorage.setItem('lexcine_blog_posts', JSON.stringify(posts));
    return newPost;
  }
}

/**
 * Exclui um post do blog por ID
 */
export async function deleteBlogPost(postId) {
  try {
    await apiRequest(`/api/blog/${encodeURIComponent(postId)}`, { method: 'DELETE' });
    return true;
  } catch (err) {
    console.warn(`[API MySQL fallback] Deletando post do blog ${postId}:`, err.message);
    let posts = JSON.parse(localStorage.getItem('lexcine_blog_posts') || '[]');
    posts = posts.filter(p => p.id != postId);
    localStorage.setItem('lexcine_blog_posts', JSON.stringify(posts));
    return true;
  }
}

/* ==========================================================================
   REAL-TIME SUBSCRIPTIONS (Polling leve na API MySQL)
   ========================================================================== */

/**
 * Assina atualizações periódicas para o chat de um usuário
 */
export function subscribeToChat(username, onNewMessage) {
  let lastSeenId = 0;
  const intervalId = setInterval(async () => {
    try {
      const msgs = await apiRequest('/api/chat');
      if (!Array.isArray(msgs)) return;
      const relevant = msgs.filter(
        (m) => (m.receiver_username === username || m.sender_username === username) && Number(m.id) > lastSeenId
      );
      if (relevant.length > 0) {
        lastSeenId = Math.max(...relevant.map((m) => Number(m.id) || 0));
        relevant.forEach((m) => onNewMessage(m));
      }
    } catch (_) {}
  }, 4000);

  return {
    unsubscribe: () => clearInterval(intervalId)
  };
}

/* ==========================================================================
   LOCADORA LEXCINE - CARTEIRA & LOCAÇÃO DE FILMES (3 DIAS / 72H)
   ========================================================================== */

export const INITIAL_WELCOME_WALLET_BALANCE = 35.00; // R$ 35,00 de boas-vindas
export const DEFAULT_RENTAL_PRICE = 6.90; // R$ 6,90 por filme
export const DEFAULT_RENTAL_DURATION_HOURS = 72; // 72 horas (3 dias) de locação

function getCleanHandle(username) {
  if (!username) return 'usuario';
  return String(username).trim().toLowerCase().replace(/^@/, '');
}

/**
 * Sincroniza a carteira digital do usuário com o banco MySQL (grava na nuvem)
 */
export async function syncWalletToSupabase(username, wallet) {
  if (!username || !wallet) return;
  const clean = getCleanHandle(username);
  try {
    await apiRequest('/api/wallets', {
      method: 'POST',
      body: JSON.stringify({
        username: clean,
        balance: Number(wallet.balance) || 0,
        transactions: Array.isArray(wallet.transactions) ? wallet.transactions.slice(0, 50) : []
      })
    });
  } catch (_) {}
}

/**
 * Baixa e sincroniza a carteira digital do usuário a partir do banco MySQL
 */
export async function syncWalletFromSupabase(username) {
  if (!username) return null;
  const clean = getCleanHandle(username);
  const key = `lexcine_wallet_${clean}`;
  try {
    const data = await apiRequest(`/api/wallets/${encodeURIComponent(clean)}`);
    if (data && data.balance !== undefined) {
      const cloudWallet = {
        balance: Number(data.balance),
        currency: 'BRL',
        transactions: Array.isArray(data.transactions) ? data.transactions : []
      };
      localStorage.setItem(key, JSON.stringify(cloudWallet));
      return cloudWallet;
    }
  } catch (_) {}
  return null;
}

/**
 * Sincroniza uma locação individual para o banco MySQL (grava na nuvem)
 */
export async function syncRentalToSupabase(rental) {
  if (!rental || !rental.id) return;
  try {
    await apiRequest('/api/rentals', {
      method: 'POST',
      body: JSON.stringify({
        id: String(rental.id),
        username: getCleanHandle(rental.username || rental.userHandle),
        imdb_id: String(rental.imdb_id || rental.imdbID || ''),
        title: String(rental.title || 'Filme sem título'),
        poster: String(rental.poster || ''),
        price: rental.price !== undefined ? Number(rental.price) : DEFAULT_RENTAL_PRICE,
        rented_at: rental.rented_at || new Date().toISOString(),
        expires_at: rental.expires_at || new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
        status: rental.status || 'active'
      })
    });
  } catch (_) {}
}

/**
 * Baixa e sincroniza todas as locações do usuário a partir do banco MySQL
 */
export async function syncRentalsFromSupabase(username) {
  if (!username) return [];
  const clean = getCleanHandle(username);
  const key = `lexcine_rentals_${clean}`;
  try {
    const data = await apiRequest(`/api/rentals/${encodeURIComponent(clean)}`);
    if (Array.isArray(data) && data.length > 0) {
      let localRentals = [];
      try {
        localRentals = JSON.parse(localStorage.getItem(key)) || [];
      } catch (_) {
        localRentals = [];
      }

      const map = new Map();
      localRentals.forEach(r => map.set(r.id, r));
      data.forEach(cloudR => {
        if (!map.has(cloudR.id)) {
          map.set(cloudR.id, {
            ...cloudR,
            userHandle: `@${clean}`,
            duration_hours: 72
          });
        }
      });
      const merged = Array.from(map.values()).sort((a, b) => new Date(b.rented_at) - new Date(a.rented_at));
      localStorage.setItem(key, JSON.stringify(merged));
      return merged;
    }
  } catch (_) {}
  return [];
}

/**
 * Retorna os dados da carteira do usuário (saldo e extrato de transações)
 */
export function getUserWallet(username) {
  const clean = getCleanHandle(username);
  const key = `lexcine_wallet_${clean}`;
  let wallet = null;
  try {
    wallet = JSON.parse(localStorage.getItem(key));
  } catch (_) {}

  if (!wallet || typeof wallet.balance !== 'number') {
    wallet = {
      balance: INITIAL_WELCOME_WALLET_BALANCE,
      currency: 'BRL',
      transactions: [
        {
          id: 'tx_welcome_' + Date.now(),
          type: 'credit',
          amount: INITIAL_WELCOME_WALLET_BALANCE,
          description: '🎁 Bônus de Boas-Vindas à Locadora',
          date: new Date().toISOString()
        }
      ]
    };
    try {
      localStorage.setItem(key, JSON.stringify(wallet));
    } catch (_) {}
    syncWalletToSupabase(username, wallet);
  }

  // Dispara sincronização com a nuvem em segundo plano
  if (!getUserWallet._syncedUsers) getUserWallet._syncedUsers = new Set();
  if (!getUserWallet._syncedUsers.has(clean)) {
    getUserWallet._syncedUsers.add(clean);
    syncWalletFromSupabase(username);
  }

  return wallet;
}

function addMonthsSameDay(dateInput, months = 1) {
  const src = dateInput ? new Date(dateInput) : new Date();
  const base = Number.isNaN(src.getTime()) ? new Date() : new Date(src.getTime());
  const origDay = base.getDate();
  const targetMonthIndex = base.getMonth() + months;
  const targetYear = base.getFullYear() + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  base.setFullYear(targetYear, normalizedMonth, Math.min(origDay, lastDayOfTargetMonth));
  return base;
}

function buildRecurringBillingRecord({
  username,
  planId = '',
  planName = 'DevCine Pass',
  amount = 0,
  method = 'Carteira',
  lastPaidAt = null,
  nextBillingDate = null,
  tenantSlug = 'devcine',
  tenantName = 'DevCine Matriz',
  status = 'active',
  linkedSlugs = []
} = {}) {
  const clean = getCleanHandle(username);
  if (!clean) return null;

  const paidDate = lastPaidAt ? new Date(lastPaidAt) : new Date();
  const validPaid = Number.isNaN(paidDate.getTime()) ? new Date() : paidDate;
  const computedNext = nextBillingDate ? new Date(nextBillingDate) : addMonthsSameDay(validPaid, 1);
  const validNext = Number.isNaN(computedNext.getTime()) ? addMonthsSameDay(validPaid, 1) : computedNext;

  let resolvedSlug = tenantSlug && TENANT_UNITS[tenantSlug] ? tenantSlug : null;
  if (!resolvedSlug) {
    if (isSuperAdmin(clean)) resolvedSlug = 'devcine';
    else if (Array.isArray(linkedSlugs)) {
      const reg = linkedSlugs.find((s) => TENANT_UNITS[s] && !TENANT_UNITS[s].requiresSuperAdmin);
      if (reg) resolvedSlug = reg;
    }
  }
  const unit = resolvedSlug ? TENANT_UNITS[resolvedSlug] : TENANT_UNITS.devcine;

  const nowMs = Date.now();
  const nextMs = validNext.getTime();
  let billingStatus = 'up_to_date';
  let statusLabel = 'Em dia';
  let daysOverdue = 0;
  let daysRemaining = Math.max(0, Math.ceil((nextMs - nowMs) / 86400000));

  if (status === 'cancelled') {
    billingStatus = 'cancelled';
    statusLabel = 'Cancelada';
  } else if (nowMs > nextMs) {
    billingStatus = 'overdue';
    statusLabel = 'Devendo';
    daysOverdue = Math.max(1, Math.floor((nowMs - nextMs) / 86400000));
    daysRemaining = 0;
  }

  return {
    username: clean,
    userHandle: `@${clean}`,
    planId,
    planName,
    amount: Math.max(0, Number(amount) || 0),
    method: method || 'Carteira',
    tenantSlug: resolvedSlug || 'devcine',
    tenantName: tenantName || unit?.name || 'DevCine Matriz',
    lastPaidAt: validPaid.toISOString(),
    nextBillingDate: validNext.toISOString(),
    billingDay: validPaid.getDate(),
    billingStatus,
    statusLabel,
    daysOverdue,
    daysRemaining
  };
}

function summarizeRecurringBillings(list = []) {
  const priority = { overdue: 0, up_to_date: 1, cancelled: 2 };
  const sorted = [...list].sort((a, b) => {
    const pa = priority[a.billingStatus] ?? 9;
    const pb = priority[b.billingStatus] ?? 9;
    if (pa !== pb) return pa - pb;
    if (a.billingStatus === 'overdue') return (b.daysOverdue || 0) - (a.daysOverdue || 0);
    return new Date(a.nextBillingDate || 0) - new Date(b.nextBillingDate || 0);
  });

  const overdueList = sorted.filter((r) => r.billingStatus === 'overdue');
  const upToDateList = sorted.filter((r) => r.billingStatus === 'up_to_date');
  const cancelledList = sorted.filter((r) => r.billingStatus === 'cancelled');

  return {
    recurringBillings: sorted,
    recurringSummary: {
      totalCount: sorted.length,
      overdueCount: overdueList.length,
      upToDateCount: upToDateList.length,
      cancelledCount: cancelledList.length,
      overdueTotal: Math.round(overdueList.reduce((acc, r) => acc + (r.amount || 0), 0) * 100) / 100,
      mrrTotal: Math.round(
        sorted
          .filter((r) => r.billingStatus !== 'cancelled')
          .reduce((acc, r) => acc + (r.amount || 0), 0) * 100
      ) / 100
    }
  };
}

function resolvePaymentTenantContext(username = '') {
  try {
    const active = getActiveTenant(getCurrentSessionUser());
    if (active && !active.noAccess && TENANT_UNITS[active.slug]) {
      return { slug: active.slug, name: active.name };
    }
  } catch (_) {}
  const clean = getCleanHandleLocal(username);
  const map = getLocalUserTenantsMap();
  const userSlugs = clean && Array.isArray(map[clean])
    ? map[clean].filter((s) => Boolean(TENANT_UNITS[s]))
    : [];
  if (userSlugs.length > 0 && TENANT_UNITS[userSlugs[0]]) {
    return { slug: userSlugs[0], name: TENANT_UNITS[userSlugs[0]].name };
  }
  if (isSuperAdmin(username)) {
    return { slug: 'devcine', name: TENANT_UNITS.devcine.name };
  }
  return { slug: 'devcine', name: TENANT_UNITS.devcine?.name || 'DevCine' };
}

function normalizePaymentLogEntry(tx, username, linkedSlugs = []) {
  if (!tx || typeof tx !== 'object') return null;
  if (tx.type === 'tenant_acl' || tx.type === 'user_auth') return null;
  const clean = getCleanHandle(username);
  if (!clean || clean.startsWith('__acl_') || clean.startsWith('__auth_')) return null;

  const desc = String(tx.description || '');
  let category = 'payment';
  if (desc.toLowerCase().includes('reembolso') || String(tx.id || '').startsWith('tx_ref_')) {
    category = 'refund';
  } else if (tx.type === 'credit' || desc.toLowerCase().includes('recarga') || String(tx.id || '').startsWith('tx_rec_')) {
    category = 'recharge';
  } else if (desc.toLowerCase().includes('assinatura') || String(tx.id || '').startsWith('tx_sub_')) {
    category = 'subscription';
  } else if (desc.toLowerCase().includes('aluguel') || desc.toLowerCase().includes('locação')) {
    category = 'rental';
  }

  let tenantSlug = tx.tenantSlug && TENANT_UNITS[tx.tenantSlug] ? tx.tenantSlug : null;
  if (!tenantSlug) {
    if (isSuperAdmin(clean)) {
      tenantSlug = 'devcine';
    } else if (Array.isArray(linkedSlugs)) {
      const regional = linkedSlugs.find((s) => TENANT_UNITS[s] && !TENANT_UNITS[s].requiresSuperAdmin);
      if (regional) tenantSlug = regional;
    }
  }
  const unit = tenantSlug ? TENANT_UNITS[tenantSlug] : null;

  let method = tx.method || '';
  if (!method) {
    const parenMatch = desc.match(/\(([^)]+)\)\s*$/);
    if (parenMatch) method = parenMatch[1].trim();
    else if (category === 'rental') method = 'Carteira';
    else if (category === 'subscription') method = 'Carteira';
    else method = 'Pix / Carteira';
  }

  const paidWithWallet = method.toLowerCase() === 'carteira';
  const amount = Math.abs(Number(tx.amount) || 0);
  if (amount <= 0) return null;

  return {
    id: tx.id || `tx_${clean}_${tx.date || Date.now()}`,
    username: clean,
    userHandle: `@${clean}`,
    type: tx.type || (category === 'recharge' || category === 'refund' ? 'credit' : 'debit'),
    category,
    amount,
    description: desc || 'Movimentação financeira',
    method,
    isExternalCashIn: category === 'recharge' || (category === 'subscription' && !paidWithWallet),
    tenantSlug: tenantSlug || 'sem-vinculo',
    tenantName: tx.tenantName || unit?.name || 'Sem base vinculada',
    date: tx.date || tx.createdAt || null
  };
}

function buildBaseFinanceSummary(paymentsLog = []) {
  const summaryMap = {};
  Object.values(TENANT_UNITS).forEach((u) => {
    summaryMap[u.slug] = {
      slug: u.slug,
      name: u.name,
      dbName: u.dbName,
      subtitle: u.subtitle,
      isMatriz: Boolean(u.isMatriz),
      totalCashIn: 0,
      rechargesTotal: 0,
      subscriptionsTotal: 0,
      rentalsTotal: 0,
      refundsTotal: 0,
      paymentsCount: 0,
      lastPaymentAt: null,
      lastPaymentAmount: 0,
      lastPaymentUser: '',
      lastPaymentMethod: '',
      lastPaymentDesc: ''
    };
  });

  const sorted = [...paymentsLog].sort(
    (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
  );

  sorted.forEach((p) => {
    const bucket = summaryMap[p.tenantSlug];
    if (!bucket) return;

    if (p.category === 'refund') {
      bucket.refundsTotal = Math.round((bucket.refundsTotal + p.amount) * 100) / 100;
      return;
    }

    bucket.paymentsCount += 1;
    if (p.category === 'recharge') {
      bucket.rechargesTotal = Math.round((bucket.rechargesTotal + p.amount) * 100) / 100;
    } else if (p.category === 'subscription') {
      bucket.subscriptionsTotal = Math.round((bucket.subscriptionsTotal + p.amount) * 100) / 100;
    } else if (p.category === 'rental') {
      bucket.rentalsTotal = Math.round((bucket.rentalsTotal + p.amount) * 100) / 100;
    }

    if (p.isExternalCashIn) {
      bucket.totalCashIn = Math.round((bucket.totalCashIn + p.amount) * 100) / 100;
    }

    if (!bucket.lastPaymentAt && p.date) {
      bucket.lastPaymentAt = p.date;
      bucket.lastPaymentAmount = p.amount;
      bucket.lastPaymentUser = p.userHandle;
      bucket.lastPaymentMethod = p.method;
      bucket.lastPaymentDesc = p.description;
    }
  });

  return Object.values(summaryMap);
}

/**
 * Adiciona saldo à carteira do usuário (Recarga)
 */
export function addWalletBalance(username, amount, method = 'Pix Instantâneo') {
  const clean = getCleanHandle(username);
  const key = `lexcine_wallet_${clean}`;
  const wallet = getUserWallet(username);
  const addVal = Math.max(0, Number(amount) || 0);
  const tenantCtx = resolvePaymentTenantContext(username);

  wallet.balance = Math.round((wallet.balance + addVal) * 100) / 100;
  if (!Array.isArray(wallet.transactions)) wallet.transactions = [];

  wallet.transactions.unshift({
    id: 'tx_rec_' + Date.now(),
    type: 'credit',
    category: 'recharge',
    amount: addVal,
    method,
    tenantSlug: tenantCtx.slug,
    tenantName: tenantCtx.name,
    description: `Recarga de Saldo (${method})`,
    date: new Date().toISOString()
  });

  try {
    localStorage.setItem(key, JSON.stringify(wallet));
  } catch (_) {}

  // Sincroniza em segundo plano com o Supabase
  syncWalletToSupabase(username, wallet);

  return wallet;
}

/**
 * Debita um valor da carteira do usuário
 */
export function deductWalletBalance(username, amount, description = 'Locação de Filme') {
  const clean = getCleanHandle(username);
  const key = `lexcine_wallet_${clean}`;
  const wallet = getUserWallet(username);
  const cost = Math.max(0, Number(amount) || 0);
  const tenantCtx = resolvePaymentTenantContext(username);

  if (wallet.balance < cost) {
    return { success: false, reason: 'insufficient_funds', balance: wallet.balance, required: cost };
  }

  wallet.balance = Math.round((wallet.balance - cost) * 100) / 100;
  if (!Array.isArray(wallet.transactions)) wallet.transactions = [];

  wallet.transactions.unshift({
    id: 'tx_deb_' + Date.now(),
    type: 'debit',
    category: description.toLowerCase().includes('assinatura') ? 'subscription' : 'rental',
    amount: cost,
    method: 'Carteira',
    tenantSlug: tenantCtx.slug,
    tenantName: tenantCtx.name,
    description,
    date: new Date().toISOString()
  });

  try {
    localStorage.setItem(key, JSON.stringify(wallet));
  } catch (_) {}

  // Sincroniza em segundo plano com o Supabase
  syncWalletToSupabase(username, wallet);

  return { success: true, balance: wallet.balance, wallet };
}

/**
 * Busca todas as locações do usuário (atualizando automaticamente o status de expirado)
 */
export function getUserRentals(username) {
  const clean = getCleanHandle(username);
  const key = `lexcine_rentals_${clean}`;
  let rentals = [];
  try {
    rentals = JSON.parse(localStorage.getItem(key)) || [];
  } catch (_) {
    rentals = [];
  }

  const now = new Date();
  let updated = false;

  rentals = rentals.map(item => {
    if (item.status === 'active') {
      // Se a locação foi gravada com a duração anterior de 48h, atualiza automaticamente para 72h (3 dias)
      if (!item.duration_hours || item.duration_hours < 72) {
        item.duration_hours = 72;
        // Concede os 3 dias completos (72 horas)
        const rentedAt = item.rented_at ? new Date(item.rented_at).getTime() : Date.now();
        const baseTime = Math.max(rentedAt, Date.now() - 60000);
        item.expires_at = new Date(baseTime + (72 * 3600 * 1000)).toISOString();
        updated = true;
      }
      const expDate = new Date(item.expires_at);
      if (now >= expDate) {
        item.status = 'expired';
        updated = true;
      }
    }
    return item;
  });

  if (updated) {
    try {
      localStorage.setItem(key, JSON.stringify(rentals));
    } catch (_) {}

    // Sincroniza também no log global da locadora se necessário
    try {
      const globalKey = 'lexcine_global_rentals_log';
      let globalLog = JSON.parse(localStorage.getItem(globalKey) || '[]');
      let gUpdated = false;
      globalLog = globalLog.map(gItem => {
        if (gItem.id && rentals.some(r => r.id === gItem.id && r.duration_hours === 72)) {
          gItem.duration_hours = 72;
          const match = rentals.find(r => r.id === gItem.id);
          if (match) gItem.expires_at = match.expires_at;
          gUpdated = true;
        }
        return gItem;
      });
      if (gUpdated) {
        localStorage.setItem(globalKey, JSON.stringify(globalLog));
      }
    } catch (_) {}
  }

  // Dispara sincronização com a nuvem em segundo plano
  if (!getUserRentals._syncedUsers) getUserRentals._syncedUsers = new Set();
  if (!getUserRentals._syncedUsers.has(clean)) {
    getUserRentals._syncedUsers.add(clean);
    syncRentalsFromSupabase(username);
  }

  return rentals;
}

/**
 * Retorna apenas as locações atualmente ativas do usuário
 */
export function getActiveUserRentals(username) {
  const all = getUserRentals(username);
  return all.filter(r => r.status === 'active');
}

/**
 * Verifica se um filme específico está atualmente alugado e ativo pelo usuário
 */
export function isMovieCurrentlyRented(username, imdbId) {
  if (!imdbId) return null;
  const activeRentals = getActiveUserRentals(username);
  return activeRentals.find(r => r.imdb_id === imdbId || r.imdbID === imdbId) || null;
}

/**
 * Realiza o aluguel de um filme na locadora
 */
export function rentMovie(username, movie, price = DEFAULT_RENTAL_PRICE, hours = DEFAULT_RENTAL_DURATION_HOURS) {
  const clean = getCleanHandle(username);
  const key = `lexcine_rentals_${clean}`;
  const imdbId = movie.imdbID || movie.imdb_id;

  if (!imdbId) {
    return { success: false, message: 'Identificador do filme inválido.' };
  }

  // Verifica se já está alugado e ativo
  const existingActive = isMovieCurrentlyRented(username, imdbId);
  if (existingActive) {
    return {
      success: false,
      message: 'Este filme já está na sua estante de alugados!',
      rental: existingActive
    };
  }

  // Verifica disponibilidade no estoque da locadora
  const stockInfo = getMovieStockItem(imdbId, movie.Title || movie.title);
  if (!stockInfo.isAvailable) {
    return {
      success: false,
      reason: 'out_of_stock',
      message: stockInfo.paused
        ? 'Este filme foi marcado como indisponível para aluguel pelo administrador.'
        : 'Este filme está sem cópias disponíveis no estoque no momento.'
    };
  }

  // Verifica benefícios da assinatura ativa (prazo estendido, limite simultâneo e aluguel grátis)
  const benefits = getRentalPlanBenefits(username);
  const isSubActive = benefits.isSubscriber;

  if (isSubActive && benefits.maxActiveRentals) {
    const activeRentals = getActiveUserRentals(username);
    if (activeRentals.length >= benefits.maxActiveRentals) {
      return {
        success: false,
        reason: 'plan_limit_reached',
        message: `Limite de ${benefits.maxActiveRentals} locações simultâneas do plano ${benefits.planName} atingido! Devolva um filme ou faça upgrade para locações ilimitadas.`
      };
    }
  }

  let effectivePrice = price;
  let effectiveHours = hours;
  let debitRes = null;
  if (isSubActive) {
    effectivePrice = 0;
    effectiveHours = benefits.durationHours || hours;
  } else {
    // Tenta debitar da carteira
    debitRes = deductWalletBalance(username, price, `Aluguel (3 Dias): ${movie.Title || movie.title}`);
    if (!debitRes.success) {
      return {
        success: false,
        reason: 'insufficient_funds',
        message: `Saldo insuficiente! Você tem R$ ${debitRes.balance.toFixed(2)}, mas o aluguel custa R$ ${price.toFixed(2)}.`,
        balance: debitRes.balance,
        required: price
      };
    }
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + effectiveHours * 3600 * 1000);
  const tenantCtx = resolvePaymentTenantContext(username);

  const rentalRecord = {
    id: 'rent_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
    username: clean,
    userHandle: username.startsWith('@') ? username : `@${username}`,
    tenantSlug: tenantCtx.slug,
    tenantName: tenantCtx.name,
    imdb_id: imdbId,
    title: movie.Title || movie.title || 'Filme sem título',
    year: movie.Year || movie.year || '',
    poster: movie.Poster || movie.poster || '',
    genre: movie.Genre || movie.genre || '',
    runtime: movie.Runtime || movie.runtime || '',
    director: movie.Director || movie.director || '',
    imdbRating: movie.imdbRating || '',
    price: Number(effectivePrice),
    rented_at: now.toISOString(),
    expires_at: expiresAt.toISOString(),
    duration_hours: effectiveHours,
    status: 'active',
    isSubscriptionRental: isSubActive
  };

  const rentals = getUserRentals(username);
  rentals.unshift(rentalRecord);
  try {
    localStorage.setItem(key, JSON.stringify(rentals));
    const globalKey = 'lexcine_global_rentals_log';
    const globalLog = JSON.parse(localStorage.getItem(globalKey) || '[]');
    if (Array.isArray(globalLog)) {
      const idx = globalLog.findIndex((r) => r && r.id === rentalId);
      if (idx !== -1) {
        globalLog[idx].status = 'returned';
        globalLog[idx].returned_at = item.returned_at;
        localStorage.setItem(globalKey, JSON.stringify(globalLog));
      }
    }
  } catch (_) {}

  // Grava no log global da locadora (para métricas e painel do Super Admin)
  try {
    const globalKey = 'lexcine_global_rentals_log';
    const globalLog = JSON.parse(localStorage.getItem(globalKey) || '[]');
    globalLog.unshift(rentalRecord);
    localStorage.setItem(globalKey, JSON.stringify(globalLog.slice(0, 500)));
  } catch (_) {}

  // Sincroniza a locação no Supabase em segundo plano
  syncRentalToSupabase(rentalRecord);

  return {
    success: true,
    message: isSubActive
      ? `👑 "${rentalRecord.title}" alugado GRÁTIS com seu plano de assinatura DevCine Pass!`
      : `🎬 "${rentalRecord.title}" alugado com sucesso por 3 dias (72 horas)!`,
    rental: rentalRecord,
    newBalance: isSubActive ? getUserWallet(username).balance : (debitRes ? debitRes.balance : 0)
  };
}

/**
 * Devolve o filme à locadora antecipadamente
 */
export function returnRentedMovie(username, rentalId) {
  const clean = getCleanHandle(username);
  const key = `lexcine_rentals_${clean}`;
  const rentals = getUserRentals(username);
  const item = rentals.find(r => r.id === rentalId);

  if (!item) {
    return { success: false, message: 'Locação não encontrada.' };
  }

  item.status = 'returned';
  item.returned_at = new Date().toISOString();

  try {
    localStorage.setItem(key, JSON.stringify(rentals));
    const globalKey = 'lexcine_global_rentals_log';
    const globalLog = JSON.parse(localStorage.getItem(globalKey) || '[]');
    if (Array.isArray(globalLog)) {
      const idx = globalLog.findIndex((r) => r && r.id === rentalId);
      if (idx !== -1) {
        globalLog[idx].status = 'returned';
        globalLog[idx].returned_at = item.returned_at;
        localStorage.setItem(globalKey, JSON.stringify(globalLog));
      }
    }
  } catch (_) {}

  // Sincroniza devolução no Supabase em segundo plano
  syncRentalToSupabase(item);

  return {
    success: true,
    message: `Filme "${item.title}" devolvido à locadora!`,
    rental: item
  };
}

/**
 * Janela padrão de tolerância para solicitação de reembolso (30 minutos)
 */
export const REFUND_TIME_LIMIT_MINUTES = 30;

/**
 * Verifica se uma locação está elegível para reembolso (em até 30 minutos após o aluguel)
 */
export function isRentalEligibleForRefund(rental) {
  if (!rental || rental.status !== 'active' || !rental.rented_at) {
    return {
      eligible: false,
      remainingMinutes: 0,
      remainingSeconds: 0,
      remainingMs: 0,
      countdown: 'Expirado',
      reason: rental?.status !== 'active' ? 'Locação não está ativa' : 'Data de início inválida'
    };
  }

  const rentedTime = new Date(rental.rented_at).getTime();
  if (isNaN(rentedTime)) {
    return {
      eligible: false,
      remainingMinutes: 0,
      remainingSeconds: 0,
      remainingMs: 0,
      countdown: 'Expirado',
      reason: 'Data de locação inválida'
    };
  }

  const maxRefundMs = REFUND_TIME_LIMIT_MINUTES * 60 * 1000;
  const elapsedMs = Date.now() - rentedTime;
  const diffMs = maxRefundMs - elapsedMs;

  if (diffMs <= 0) {
    return {
      eligible: false,
      remainingMinutes: 0,
      remainingSeconds: 0,
      remainingMs: 0,
      countdown: 'Prazo expirado',
      reason: 'Prazo de 30 minutos ultrapassado'
    };
  }

  const totalSecs = Math.floor(diffMs / 1000);
  const remainingMinutes = Math.floor(totalSecs / 60);
  const remainingSeconds = totalSecs % 60;
  const countdown = `${remainingMinutes}m ${String(remainingSeconds).padStart(2, '0')}s`;

  return {
    eligible: true,
    remainingMinutes,
    remainingSeconds,
    remainingMs: diffMs,
    countdown
  };
}

/**
 * Processa a solicitação de reembolso de um filme alugado dentro do prazo de 30 minutos
 */
export function refundRentedMovie(username, rentalId, reason = 'Cancelamento e reembolso em até 30 minutos') {
  const clean = getCleanHandle(username);
  const key = `lexcine_rentals_${clean}`;
  const rentals = getUserRentals(username);
  const item = rentals.find(r => r.id === rentalId);

  if (!item) {
    return { success: false, message: 'Locação não encontrada.' };
  }

  if (item.status === 'refunded') {
    return { success: false, message: 'Este filme já foi reembolsado anteriormente.' };
  }

  if (item.status !== 'active') {
    return { success: false, message: 'Apenas locações ativas podem ser reembolsadas.' };
  }

  const eligibility = isRentalEligibleForRefund(item);
  if (!eligibility.eligible) {
    return { 
      success: false, 
      message: 'O prazo de 30 minutos para solicitação de reembolso já expirou.' 
    };
  }

  const refundVal = Number(item.price || DEFAULT_RENTAL_PRICE);

  // 1. Atualiza status da locação
  item.status = 'refunded';
  item.refunded_at = new Date().toISOString();
  item.refund_amount = refundVal;
  item.refund_reason = reason;

  try {
    localStorage.setItem(key, JSON.stringify(rentals));
    const globalKey = 'lexcine_global_rentals_log';
    const globalLog = JSON.parse(localStorage.getItem(globalKey) || '[]');
    if (Array.isArray(globalLog)) {
      const idx = globalLog.findIndex((r) => r && r.id === rentalId);
      if (idx !== -1) {
        globalLog[idx].status = 'returned';
        globalLog[idx].returned_at = item.returned_at;
        localStorage.setItem(globalKey, JSON.stringify(globalLog));
      }
    }
  } catch (_) {}

  // 2. Estorna o valor integral para a carteira digital do cliente
  const walletKey = `lexcine_wallet_${clean}`;
  const wallet = getUserWallet(username);
  wallet.balance = Math.round((wallet.balance + refundVal) * 100) / 100;
  if (!Array.isArray(wallet.transactions)) wallet.transactions = [];
  wallet.transactions.unshift({
    id: 'tx_ref_' + Date.now(),
    type: 'credit',
    amount: refundVal,
    description: `💰 Reembolso de Locação (Até 30min): ${item.title}`,
    date: new Date().toISOString()
  });

  try {
    localStorage.setItem(walletKey, JSON.stringify(wallet));
  } catch (_) {}

  // 3. Atualiza o log global da locadora (Super Admin)
  try {
    const globalKey = 'lexcine_global_rentals_log';
    let globalLog = JSON.parse(localStorage.getItem(globalKey) || '[]');
    const gItem = globalLog.find(g => g.id === rentalId);
    if (gItem) {
      gItem.status = 'refunded';
      gItem.refunded_at = item.refunded_at;
      gItem.refund_amount = refundVal;
    }
    localStorage.setItem(globalKey, JSON.stringify(globalLog));
  } catch (_) {}

  // Sincroniza reembolso e novo saldo da carteira no Supabase em segundo plano
  syncRentalToSupabase(item);
  syncWalletToSupabase(username, wallet);

  // 4. Se a fita existir no banco local do terminal legado SISLOC, libera-a de volta para DISPONÍVEL
  try {
    const dosKey = 'sisloc_db_1995';
    let dosDb = JSON.parse(localStorage.getItem(dosKey) || '{}');
    if (Array.isArray(dosDb.tapes)) {
      const matchTape = dosDb.tapes.find(t => t.title && (t.title.toLowerCase() === item.title.toLowerCase() || item.title.toLowerCase().includes(t.title.toLowerCase())));
      if (matchTape && matchTape.status === 'ALUGADO') {
        matchTape.status = 'DISPONÍVEL';
        localStorage.setItem(dosKey, JSON.stringify(dosDb));
      }
    }
  } catch (_) {}

  return {
    success: true,
    message: `💰 Reembolso de R$ ${refundVal.toFixed(2)} aprovado com sucesso! O valor foi estornado para a sua Carteira Digital.`,
    rental: item,
    refundAmount: refundVal,
    newBalance: wallet.balance
  };
}

/**
 * Sincroniza assinatura do usuário para o backend MySQL (em segundo plano)
 */
export async function syncSubscriptionToSupabase(username, sub) {
  if (!username || !sub) return;
  const clean = getCleanHandle(username);
  try {
    await apiRequest('/api/subscriptions', {
      method: 'POST',
      body: JSON.stringify({
        username: clean,
        planId: sub.planId,
        planName: sub.planName,
        price: Number(sub.price) || 0,
        paymentMethod: sub.paymentMethod || 'Carteira',
        status: sub.status || 'active',
        startedAt: sub.startedAt || new Date().toISOString(),
        expiresAt: sub.expiresAt || new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString()
      })
    });
  } catch (_) {}
}

/**
 * Retorna estatísticas gerais da locadora (snapshot local imediato)
 */
export function getLocadoraAdminStats() {
  try {
    const rentalMap = new Map();
    const globalLog = JSON.parse(localStorage.getItem('lexcine_global_rentals_log') || '[]');
    if (Array.isArray(globalLog)) {
      globalLog.forEach((r) => {
        if (r && r.id) rentalMap.set(r.id, r);
      });
    }

    const profileSet = new Set();
    let subscriptionRevenue = 0;
    let activeSubscribers = 0;

    try {
      const localAccounts = JSON.parse(localStorage.getItem('devcine_accounts') || localStorage.getItem('lexcine_accounts') || '{}');
      Object.keys(localAccounts).forEach((u) => profileSet.add(getCleanHandle(u)));
    } catch (_) {}

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('lexcine_rentals_')) {
        const u = k.replace('lexcine_rentals_', '');
        profileSet.add(u);
        try {
          const list = JSON.parse(localStorage.getItem(k) || '[]');
          if (Array.isArray(list)) {
            list.forEach((r) => {
              if (r && r.id && !rentalMap.has(r.id)) {
                rentalMap.set(r.id, { ...r, userHandle: r.userHandle || `@${u}` });
              }
            });
          }
        } catch (_) {}
      } else if (k.startsWith('lexcine_sub_')) {
        const u = k.replace('lexcine_sub_', '');
        profileSet.add(u);
        try {
          const sub = JSON.parse(localStorage.getItem(k) || 'null');
          if (sub && sub.status === 'active') {
            activeSubscribers++;
            subscriptionRevenue += Number(sub.price) || 0;
          }
        } catch (_) {}
      }
    }

    const allRentals = Array.from(rentalMap.values()).sort(
      (a, b) => new Date(b.rented_at || 0) - new Date(a.rented_at || 0)
    );
    const rentalRevenue = allRentals
      .filter((r) => r.status !== 'refunded')
      .reduce((acc, curr) => acc + (Number(curr.price) || 0), 0);
    const activeRentals = allRentals.filter((r) => r.status === 'active').length;
    const returnedRentals = allRentals.filter((r) => r.status === 'returned').length;
    const refundedRentals = allRentals.filter((r) => r.status === 'refunded').length;

    const countByMovie = {};
    allRentals.forEach((r) => {
      const key = r.title || r.imdb_id;
      countByMovie[key] = (countByMovie[key] || 0) + 1;
    });

    const topMovies = Object.entries(countByMovie)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([title, count]) => ({ title, count }));

    const localTenantsMap = getLocalUserTenantsMap();
    const localAdminTenantsMap = getLocalUserAdminTenantsMap();
    const localStatusMap = getLocalUserStatusMap();
    const localPaymentMap = new Map();
    const recurringMap = new Map();

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('lexcine_sub_')) continue;
      const u = getCleanHandle(k.replace('lexcine_sub_', ''));
      if (!u || u.startsWith('__acl_') || u.startsWith('__auth_')) continue;
      try {
        const sub = JSON.parse(localStorage.getItem(k) || 'null');
        if (sub && (sub.planName || sub.planId)) {
          const userLinked = Array.isArray(localTenantsMap[u]) ? localTenantsMap[u] : [];
          const rec = buildRecurringBillingRecord({
            username: u,
            planId: sub.planId || '',
            planName: sub.planName || 'DevCine Pass',
            amount: Number(sub.price) || 0,
            method: sub.paymentMethod || 'Carteira',
            lastPaidAt: sub.lastPaidAt || sub.subscribedAt,
            nextBillingDate: sub.nextBillingDate || sub.expiresAt,
            tenantSlug: sub.tenantSlug,
            tenantName: sub.tenantName,
            status: sub.status || 'active',
            linkedSlugs: userLinked
          });
          if (rec) recurringMap.set(u, rec);
        }
      } catch (_) {}
    }

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('lexcine_wallet_')) continue;
      const u = k.replace('lexcine_wallet_', '');
      if (!u || u.startsWith('__acl_') || u.startsWith('__auth_')) continue;
      profileSet.add(u);
      try {
        const w = JSON.parse(localStorage.getItem(k) || 'null');
        const txs = Array.isArray(w?.transactions) ? w.transactions : [];
        const userLinked = Array.isArray(localTenantsMap[u]) ? localTenantsMap[u] : [];
        txs.forEach((tx) => {
          const entry = normalizePaymentLogEntry(tx, u, userLinked);
          if (entry && !localPaymentMap.has(entry.id)) {
            localPaymentMap.set(entry.id, entry);
          }
        });
        if (!recurringMap.has(u)) {
          const subTxs = txs
            .filter((tx) => typeof tx?.description === 'string' && tx.description.includes('Assinatura DevCine Pass'))
            .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
          if (subTxs.length > 0) {
            const latest = subTxs[0];
            const planMatch = String(latest.description || '').match(/Plano\s+([^(]+)/i);
            const rec = buildRecurringBillingRecord({
              username: u,
              planId: latest.planId || '',
              planName: latest.planName || (planMatch ? planMatch[1].trim() : 'DevCine Pass'),
              amount: Math.abs(Number(latest.amount) || 0),
              method: latest.method || 'Pix / Carteira',
              lastPaidAt: latest.date,
              nextBillingDate: latest.nextBillingDate || null,
              tenantSlug: latest.tenantSlug,
              tenantName: latest.tenantName,
              status: 'active',
              linkedSlugs: userLinked
            });
            if (rec) recurringMap.set(u, rec);
          }
        }
      } catch (_) {}
    }

    const paymentsLog = Array.from(localPaymentMap.values()).sort(
      (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
    );
    const baseFinanceSummary = buildBaseFinanceSummary(paymentsLog);
    const { recurringBillings, recurringSummary } = summarizeRecurringBillings(Array.from(recurringMap.values()));

    const localProfiles = Array.from(profileSet)
      .filter((u) => !u.startsWith('__acl_') && !u.startsWith('__auth_') && localStatusMap[u] !== 'deleted')
      .map((u) => {
        const pIsSuper = isSuperAdmin(u);
        const rec = recurringMap.get(u) || null;
        return {
          username: `@${u}`,
          displayName: u,
          email: '',
          avatarUrl: '',
          role: pIsSuper ? 'super_admin' : 'user',
          status: pIsSuper ? 'active' : (localStatusMap[u] === 'inactive' ? 'inactive' : 'active'),
          linkedTenants: pIsSuper ? Object.keys(TENANT_UNITS) : (Array.isArray(localTenantsMap[u]) ? localTenantsMap[u] : []),
          adminTenants: pIsSuper ? Object.keys(TENANT_UNITS) : (Array.isArray(localAdminTenantsMap[u]) ? localAdminTenantsMap[u] : []),
          createdAt: null,
          rentalsCount: allRentals.filter((r) => getCleanHandle(r.username || r.userHandle || '') === u).length,
          walletBalance: null,
          planName: rec?.planName || null,
          billing: rec
        };
      });
    return {
      totalProfiles: Math.max(localProfiles.length, 1),
      profiles: localProfiles,
      totalRentals: allRentals.length,
      rentalRevenue: Math.round(rentalRevenue * 100) / 100,
      subscriptionRevenue: Math.round(subscriptionRevenue * 100) / 100,
      totalRevenue: Math.round((rentalRevenue + subscriptionRevenue) * 100) / 100,
      activeSubscribers,
      activeRentals,
      returnedRentals,
      refundedRentals,
      topMovies,
      recentRentals: allRentals.slice(0, 25),
      allRentalsForInventory: allRentals,
      paymentsLog: paymentsLog.slice(0, 200),
      baseFinanceSummary,
      recurringBillings,
      recurringSummary
    };
  } catch (_) {
    return {
      totalProfiles: 0,
      totalRentals: 0,
      rentalRevenue: 0,
      subscriptionRevenue: 0,
      totalRevenue: 0,
      activeSubscribers: 0,
      activeRentals: 0,
      returnedRentals: 0,
      refundedRentals: 0,
      topMovies: [],
      recentRentals: [],
      paymentsLog: [],
      baseFinanceSummary: buildBaseFinanceSummary([]),
      recurringBillings: [],
      recurringSummary: { totalCount: 0, overdueCount: 0, upToDateCount: 0, cancelledCount: 0, overdueTotal: 0, mrrTotal: 0 }
    };
  }
}

/**
 * Busca estatísticas reais de todos os perfis, locações e planos direto do MySQL (com fallback para API atual)
 */
export async function getLocadoraAdminStatsAsync() {
  const localStats = getLocadoraAdminStats();
  await syncMovieInventoryFromCloud().catch(() => {});

  // 1. Tenta o endpoint consolidado /api/admin/stats (se backend já estiver atualizado)
  try {
    const cloudStats = await apiRequest('/api/admin/stats');
    if (cloudStats && typeof cloudStats.totalProfiles === 'number') {
      if (Array.isArray(cloudStats.profiles)) {
        const map = getLocalUserTenantsMap();
        const adminMap = getLocalUserAdminTenantsMap();
        cloudStats.profiles.forEach((p) => {
          const handle = getCleanHandleLocal(p.username || '');
          if (handle && Array.isArray(p.linkedTenants)) {
            map[handle] = p.linkedTenants;
          }
          if (handle && Array.isArray(p.adminTenants)) {
            adminMap[handle] = p.adminTenants;
          }
        });
        saveLocalUserTenantsMap(map);
        saveLocalUserAdminTenantsMap(adminMap);
      }
      return {
        ...localStats,
        ...cloudStats,
        cloudApiSynced: true,
        totalProfiles: Math.max(cloudStats.totalProfiles, localStats.totalProfiles)
      };
    }
  } catch (_) {
    // Fallback para os endpoints já ativos no Easypanel (/api/profiles, /api/rentals/:u, /api/wallets/:u)
  }

  try {
    const profiles = await apiRequest('/api/profiles');
    if (!Array.isArray(profiles) || profiles.length === 0) return localStats;

    const usernames = Array.from(
      new Set(
        profiles
          .map((p) => getCleanHandle(p.username || p.usuario || ''))
          .filter(Boolean)
      )
    );

    const rentalMap = new Map();
    localStats.recentRentals.forEach((r) => {
      if (r && r.id) rentalMap.set(r.id, r);
    });

    let cloudSubRevenue = 0;
    let cloudSubCount = 0;
    const rentalsCountByUser = {};
    const walletByUser = {};
    const planByUser = {};
    const aclByUser = {};
    const aclAdminByUser = {};
    const aclStatusByUser = {};
    const rawWalletTxsByUser = {};
    const subTxByUser = {};

    await Promise.all(
      usernames.map(async (u) => {
        try {
          const userRentals = await apiRequest(`/api/rentals/${encodeURIComponent(u)}`);
          if (Array.isArray(userRentals)) {
            rentalsCountByUser[u] = userRentals.length;
            userRentals.forEach((r) => {
              if (r && r.id) {
                rentalMap.set(r.id, {
                  ...r,
                  username: u,
                  userHandle: `@${u}`
                });
              }
            });
          }
        } catch (_) {}

        try {
          const wallet = await apiRequest(`/api/wallets/${encodeURIComponent(u)}`);
          if (wallet) {
            if (wallet.balance !== undefined) walletByUser[u] = Number(wallet.balance);
            const txs = Array.isArray(wallet.transactions)
              ? wallet.transactions
              : (typeof wallet.transacoes === 'string'
                ? (() => { try { return JSON.parse(wallet.transacoes); } catch (_) { return []; } })()
                : (Array.isArray(wallet.transacoes) ? wallet.transacoes : []));
            rawWalletTxsByUser[u] = txs;
            if (Array.isArray(txs)) {
              const subTxs = txs
                .filter((tx) => typeof tx?.description === 'string' && tx.description.includes('Assinatura DevCine Pass'))
                .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
              if (subTxs.length > 0) {
                const subTx = subTxs[0];
                subTxByUser[u] = subTx;
                cloudSubCount++;
                cloudSubRevenue += Math.abs(Number(subTx.amount) || 0);
                const planMatch = subTx.description.match(/Plano\s+([^(]+)/i);
                planByUser[u] = subTx.planName || (planMatch ? planMatch[1].trim() : 'DevCine Pass');
              }
            }
          }
        } catch (_) {}

        if (!isSuperAdmin(u)) {
          try {
            const aclWallet = await apiRequest(`/api/wallets/${encodeURIComponent(`__acl_${u}`)}`);
            const rec = parseAclWalletRecord(aclWallet);
            if (rec !== null) {
              aclByUser[u] = rec.rawSavedSlugs;
              aclAdminByUser[u] = rec.rawAdminSlugs;
              aclStatusByUser[u] = rec.accountStatus;
            } else if (aclWallet === null) {
              aclByUser[u] = [];
              aclAdminByUser[u] = [];
              aclStatusByUser[u] = 'active';
            }
          } catch (_) {}
        }
      })
    );

    const localTenantsMap = getLocalUserTenantsMap();
    const localAdminTenantsMap = getLocalUserAdminTenantsMap();
    const localStatusMap = getLocalUserStatusMap();
    const localRecurringLookup = new Map(
      (Array.isArray(localStats.recurringBillings) ? localStats.recurringBillings : []).map((r) => [r.username, r])
    );
    const enrichedRecurringList = [];

    const enrichedProfiles = profiles
      .filter((p) => {
        const clean = getCleanHandle(p.username || p.usuario || '');
        const resolvedStatus = aclStatusByUser[clean] || localStatusMap[clean] || p.status || 'active';
        return clean !== 'admin' && !clean.startsWith('__acl_') && !clean.startsWith('__auth_') && resolvedStatus !== 'deleted';
      })
      .map((p) => {
        const clean = getCleanHandle(p.username || p.usuario || '');
        const pIsSuper = isSuperAdmin(clean) || p.role === 'super_admin' || p.funcao === 'super_admin';
        const status = pIsSuper ? 'active' : (aclStatusByUser[clean] || p.status || localStatusMap[clean] || 'active');
        const linkedTenants = pIsSuper
          ? Object.keys(TENANT_UNITS)
          : (Array.isArray(aclByUser[clean])
            ? aclByUser[clean]
            : (Array.isArray(localTenantsMap[clean]) ? localTenantsMap[clean] : []));
        const adminTenants = pIsSuper
          ? Object.keys(TENANT_UNITS)
          : (Array.isArray(aclAdminByUser[clean])
            ? aclAdminByUser[clean]
            : (Array.isArray(localAdminTenantsMap[clean]) ? localAdminTenantsMap[clean] : []));
        if (!pIsSuper && clean && Array.isArray(aclByUser[clean])) {
          localTenantsMap[clean] = aclByUser[clean];
          localAdminTenantsMap[clean] = aclAdminByUser[clean] || [];
          localStatusMap[clean] = status;
        }

        let billing = null;
        const cloudSubTx = subTxByUser[clean];
        const localRec = localRecurringLookup.get(clean);
        if (cloudSubTx) {
          const useLocalDate = localRec && new Date(localRec.lastPaidAt || 0) >= new Date(cloudSubTx.date || 0);
          billing = buildRecurringBillingRecord({
            username: clean,
            planId: (useLocalDate ? localRec.planId : cloudSubTx.planId) || '',
            planName: (useLocalDate ? localRec.planName : planByUser[clean]) || 'DevCine Pass',
            amount: Math.abs(Number(useLocalDate ? localRec.amount : cloudSubTx.amount) || 0),
            method: (useLocalDate ? localRec.method : cloudSubTx.method) || 'Carteira',
            lastPaidAt: useLocalDate ? localRec.lastPaidAt : cloudSubTx.date,
            nextBillingDate: useLocalDate ? localRec.nextBillingDate : (cloudSubTx.nextBillingDate || null),
            tenantSlug: useLocalDate ? localRec.tenantSlug : cloudSubTx.tenantSlug,
            tenantName: useLocalDate ? localRec.tenantName : cloudSubTx.tenantName,
            status: useLocalDate && localRec.billingStatus === 'cancelled' ? 'cancelled' : 'active',
            linkedSlugs: linkedTenants
          });
        } else if (localRec) {
          billing = buildRecurringBillingRecord({
            ...localRec,
            status: localRec.billingStatus === 'cancelled' ? 'cancelled' : 'active',
            linkedSlugs: linkedTenants
          });
        }
        if (billing) enrichedRecurringList.push(billing);

        return {
          username: `@${clean}`,
          displayName: p.display_name || p.nome_exibicao || clean,
          email: p.email || '',
          avatarUrl: p.avatar_url || '',
          role: pIsSuper ? 'super_admin' : (adminTenants.length > 0 ? 'admin' : 'user'),
          status,
          linkedTenants,
          adminTenants,
          createdAt: p.created_at || p.criado_em || null,
          rentalsCount: rentalsCountByUser[clean] || 0,
          walletBalance: walletByUser[clean] !== undefined ? walletByUser[clean] : null,
          planName: planByUser[clean] || billing?.planName || null,
          billing
        };
      });
    saveLocalUserTenantsMap(localTenantsMap);
    saveLocalUserAdminTenantsMap(localAdminTenantsMap);
    saveLocalUserStatusMap(localStatusMap);

    const allRentals = Array.from(rentalMap.values()).sort(
      (a, b) => new Date(b.rented_at || 0) - new Date(a.rented_at || 0)
    );

    const rentalRevenue = allRentals
      .filter((r) => r.status !== 'refunded')
      .reduce((acc, r) => acc + (Number(r.price) || 0), 0);
    const subscriptionRevenue = Math.max(cloudSubRevenue, localStats.subscriptionRevenue);
    const activeSubscribers = Math.max(cloudSubCount, localStats.activeSubscribers);

    const activeRentals = allRentals.filter((r) => r.status === 'active').length;
    const returnedRentals = allRentals.filter((r) => r.status === 'returned').length;
    const refundedRentals = allRentals.filter((r) => r.status === 'refunded').length;

    const countByMovie = {};
    allRentals.forEach((r) => {
      const key = r.title || r.imdb_id;
      countByMovie[key] = (countByMovie[key] || 0) + 1;
    });

    const topMovies = Object.entries(countByMovie)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([title, count]) => ({ title, count }));

    const mergedPaymentMap = new Map();
    if (Array.isArray(localStats.paymentsLog)) {
      localStats.paymentsLog.forEach((entry) => {
        if (entry && entry.id) mergedPaymentMap.set(entry.id, entry);
      });
    }
    const profileLinkedLookup = new Map(
      enrichedProfiles.map((p) => [getCleanHandle(p.username), p.linkedTenants || []])
    );
    Object.entries(rawWalletTxsByUser).forEach(([u, txs]) => {
      const linked = profileLinkedLookup.get(u) || localTenantsMap[u] || [];
      if (Array.isArray(txs)) {
        txs.forEach((tx) => {
          const entry = normalizePaymentLogEntry(tx, u, linked);
          if (entry) {
            mergedPaymentMap.set(entry.id, entry);
          }
        });
      }
    });
    const paymentsLog = Array.from(mergedPaymentMap.values()).sort(
      (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
    );
    const baseFinanceSummary = buildBaseFinanceSummary(paymentsLog);
    const { recurringBillings, recurringSummary } = summarizeRecurringBillings(enrichedRecurringList);

    return {
      cloudApiSynced: true,
      totalProfiles: enrichedProfiles.length,
      profiles: enrichedProfiles,
      totalRentals: allRentals.length,
      rentalRevenue: Math.round(rentalRevenue * 100) / 100,
      subscriptionRevenue: Math.round(subscriptionRevenue * 100) / 100,
      totalRevenue: Math.round((rentalRevenue + subscriptionRevenue) * 100) / 100,
      activeSubscribers,
      activeRentals,
      returnedRentals,
      refundedRentals,
      topMovies,
      recentRentals: allRentals.slice(0, 25),
      allRentalsForInventory: allRentals,
      paymentsLog: paymentsLog.slice(0, 250),
      baseFinanceSummary,
      recurringBillings,
      recurringSummary
    };
  } catch (_) {
    return { ...localStats, cloudApiSynced: false };
  }
}

// ==========================================================================
// SISTEMA DE ASSINATURA LETROBOX PASS (ESTILO NETFLIX)
// ==========================================================================

export const SUBSCRIPTION_PLANS = {
  basico: {
    id: 'basico',
    name: 'Básico Retrô',
    badge: 'SÓCIO PRATA',
    badgeColor: 'linear-gradient(135deg, #9ca3af, #4b5563)',
    price: 19.90,
    hasAds: true,
    canDownloadOffline: false,
    resolution: '1080p Full HD',
    screens: 1,
    rentalDurationHours: 72,
    maxActiveRentals: 3,
    features: [
      'Até 3 locações simultâneas grátis (3 dias cada)',
      'Com anúncios durante a exibição',
      'Apenas streaming online (sem download)',
      'Qualidade Full HD 1080p • 1 tela',
      'Carteirinha de Sócio Prata'
    ]
  },
  padrao: {
    id: 'padrao',
    name: 'Padrão Cinephile',
    popular: true,
    badge: 'SÓCIO OURO',
    badgeColor: 'linear-gradient(135deg, #f59e0b, #d97706)',
    price: 34.90,
    hasAds: false,
    canDownloadOffline: true,
    resolution: '4K Ultra HD + HDR',
    screens: 2,
    rentalDurationHours: 168,
    maxActiveRentals: null,
    features: [
      'Locações ilimitadas grátis • Prazo estendido de 7 dias',
      '100% Sem anúncios',
      'Baixar filmes para assistir offline',
      'Qualidade 4K Ultra HD + HDR • 2 telas',
      'Modo Nostalgia VHS Retrô & Som Hi-Fi',
      'Carteirinha de Sócio Ouro'
    ]
  },
  premium: {
    id: 'premium',
    name: 'Premium VIP Família',
    badge: 'SÓCIO DIAMANTE',
    badgeColor: 'linear-gradient(135deg, #06b6d4, #3b82f6)',
    price: 54.90,
    hasAds: false,
    canDownloadOffline: true,
    resolution: '4K Dolby Vision & Atmos',
    screens: 4,
    rentalDurationHours: 720,
    maxActiveRentals: null,
    features: [
      'Locações ilimitadas grátis • Prazo VIP de 1 mês',
      '100% Sem anúncios em todos os aparelhos',
      'Baixar offline ilimitado em até 4 telas',
      'Qualidade 4K Dolby Vision & Atmos',
      'Badge Diamante Exclusiva no Chat',
      'Carteirinha de Sócio VIP Diamante'
    ]
  }
};

/**
 * Retorna os benefícios de locadora conforme a assinatura ativa do usuário
 */
export function getRentalPlanBenefits(username) {
  const sub = getUserSubscription(username);
  if (sub && sub.status === 'active') {
    const plan = SUBSCRIPTION_PLANS[sub.planId] || SUBSCRIPTION_PLANS.padrao;
    const durationHours = plan.rentalDurationHours || DEFAULT_RENTAL_DURATION_HOURS;
    const durationDays = Math.round(durationHours / 24);
    const durationLabel = durationDays >= 30 ? '1 mês' : `${durationDays} dias`;
    const shortPlanName = (plan.name || 'Pass')
      .replace(' Família', '')
      .replace(' Retrô', '')
      .replace(' Cinephile', '');
    return {
      isSubscriber: true,
      planId: plan.id,
      planName: plan.name,
      shortPlanName,
      badge: plan.badge,
      price: 0,
      durationHours,
      durationDays,
      durationLabel,
      maxActiveRentals: plan.maxActiveRentals ?? null
    };
  }

  return {
    isSubscriber: false,
    planId: null,
    planName: 'Avulso',
    shortPlanName: 'Avulso',
    badge: null,
    price: DEFAULT_RENTAL_PRICE,
    durationHours: DEFAULT_RENTAL_DURATION_HOURS,
    durationDays: Math.round(DEFAULT_RENTAL_DURATION_HOURS / 24),
    durationLabel: `${Math.round(DEFAULT_RENTAL_DURATION_HOURS / 24)} dias`,
    maxActiveRentals: null
  };
}

/**
 * Retorna a assinatura ativa do usuário
 */
export function getUserSubscription(username) {
  if (!username) return null;
  const clean = getCleanHandle(username);
  const key = `lexcine_sub_${clean}`;
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (data && data.status === 'active') {
      const now = new Date();
      if (new Date(data.expiresAt) > now) {
        return data;
      } else {
        data.status = 'expired';
        localStorage.setItem(key, JSON.stringify(data));
      }
    }
    return data || null;
  } catch (_) {
    return null;
  }
}

/**
 * Assina ou altera o plano do usuário
 */
export function subscribeUserPlan(username, planId, paymentMethod = 'Carteira') {
  if (!username) return { success: false, message: 'Usuário não autenticado.' };
  const plan = SUBSCRIPTION_PLANS[planId];
  if (!plan) return { success: false, message: 'Plano inválido selecionado.' };

  const clean = getCleanHandle(username);
  const key = `lexcine_sub_${clean}`;

  // Se o pagamento for via saldo da Carteira, realiza o débito
  if (paymentMethod === 'Carteira') {
    const debitRes = deductWalletBalance(username, plan.price, `Assinatura DevCine Pass: Plano ${plan.name}`);
    if (!debitRes.success) {
      return {
        success: false,
        reason: 'insufficient_funds',
        message: `Saldo insuficiente! Você tem R$ ${debitRes.balance.toFixed(2)}, mas a assinatura do Plano ${plan.name} custa R$ ${plan.price.toFixed(2)}.`,
        balance: debitRes.balance,
        required: plan.price
      };
    }
  }

  const now = new Date();
  const nextBillingDate = addMonthsSameDay(now, 1);
  const expiresAt = nextBillingDate;
  const tenantCtx = resolvePaymentTenantContext(username);

  const subRecord = {
    planId: plan.id,
    planName: plan.name,
    price: plan.price,
    hasAds: plan.hasAds,
    canDownloadOffline: plan.canDownloadOffline,
    resolution: plan.resolution,
    screens: plan.screens,
    badge: plan.badge,
    badgeColor: plan.badgeColor,
    paymentMethod,
    tenantSlug: tenantCtx.slug,
    tenantName: tenantCtx.name,
    billingDay: now.getDate(),
    lastPaidAt: now.toISOString(),
    subscribedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    nextBillingDate: nextBillingDate.toISOString(),
    status: 'active'
  };

  try {
    localStorage.setItem(key, JSON.stringify(subRecord));
  } catch (_) {}

  // Sincroniza assinatura com o banco MySQL e registra histórico na carteira se pago via Pix/Cartão
  syncSubscriptionToSupabase(username, subRecord);
  if (paymentMethod !== 'Carteira') {
    const wallet = getUserWallet(username);
    if (!Array.isArray(wallet.transactions)) wallet.transactions = [];
    wallet.transactions.unshift({
      id: 'tx_sub_' + Date.now(),
      type: 'debit',
      category: 'subscription',
      amount: plan.price,
      method: paymentMethod,
      planId: plan.id,
      planName: plan.name,
      nextBillingDate: nextBillingDate.toISOString(),
      tenantSlug: tenantCtx.slug,
      tenantName: tenantCtx.name,
      description: `Assinatura DevCine Pass: Plano ${plan.name} (${paymentMethod})`,
      date: now.toISOString()
    });
    try {
      localStorage.setItem(`lexcine_wallet_${clean}`, JSON.stringify(wallet));
    } catch (_) {}
    syncWalletToSupabase(username, wallet);
  }

  return {
    success: true,
    message: `👑 Parabéns! Assinatura do Plano ${plan.name} ativada com sucesso! Aproveite filmes ilimitados sem custos adicionais.`,
    subscription: subRecord
  };
}

/**
 * Cancela a renovação da assinatura
 */
export function cancelUserSubscription(username) {
  if (!username) return { success: false, message: 'Usuário não autenticado.' };
  const clean = getCleanHandle(username);
  const key = `lexcine_sub_${clean}`;
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (data && data.status === 'active') {
      data.status = 'cancelled';
      localStorage.setItem(key, JSON.stringify(data));
      return { success: true, message: 'Assinatura cancelada com sucesso. Você ainda poderá usar até a data de expiração.' };
    }
  } catch (_) {}
  return { success: false, message: 'Nenhuma assinatura ativa para cancelar.' };
}

/**
 * Registra pagamento mensal recorrente (baixa / renovação de mensalidade) pelo Super Admin
 */
export async function registerRecurringPayment(username, options = {}) {
  const adminUser = options?.adminUser || getCurrentSessionUser();
  if (!hasSuperAdminAccess(adminUser)) {
    return { success: false, message: 'Apenas o Super Admin pode registrar baixa de cobrança recorrente.' };
  }
  const clean = getCleanHandle(username);
  if (!clean) {
    return { success: false, message: 'Usuário inválido.' };
  }

  const now = new Date();
  const nextBillingDate = addMonthsSameDay(now, 1);
  const subKey = `lexcine_sub_${clean}`;
  let existingSub = null;
  try {
    existingSub = JSON.parse(localStorage.getItem(subKey) || 'null');
  } catch (_) {}

  const planObj = SUBSCRIPTION_PLANS[existingSub?.planId || options?.planId || 'padrao']
    || Object.values(SUBSCRIPTION_PLANS).find((p) => p.name.toLowerCase() === String(options?.planName || '').toLowerCase())
    || SUBSCRIPTION_PLANS.padrao;

  const amount = Number(options?.amount ?? existingSub?.price ?? planObj.price) || planObj.price;
  const planName = options?.planName || existingSub?.planName || planObj.name;
  const method = options?.method || existingSub?.paymentMethod || 'Pix Recorrente';
  const tenantSlug = options?.tenantSlug && TENANT_UNITS[options.tenantSlug]
    ? options.tenantSlug
    : (existingSub?.tenantSlug || resolvePaymentTenantContext(clean).slug);
  const tenantName = TENANT_UNITS[tenantSlug]?.name || 'DevCine Matriz';

  const updatedSub = {
    ...(existingSub || {}),
    planId: existingSub?.planId || planObj.id,
    planName,
    price: amount,
    paymentMethod: method,
    tenantSlug,
    tenantName,
    billingDay: now.getDate(),
    lastPaidAt: now.toISOString(),
    subscribedAt: existingSub?.subscribedAt || now.toISOString(),
    expiresAt: nextBillingDate.toISOString(),
    nextBillingDate: nextBillingDate.toISOString(),
    status: 'active'
  };

  try {
    localStorage.setItem(subKey, JSON.stringify(updatedSub));
  } catch (_) {}

  let wallet = getUserWallet(clean);
  try {
    const cloudWallet = await apiRequest(`/api/wallets/${encodeURIComponent(clean)}`);
    if (cloudWallet && Array.isArray(cloudWallet.transactions)) {
      wallet = {
        balance: Number(cloudWallet.balance ?? wallet.balance ?? 0),
        transactions: cloudWallet.transactions
      };
    }
  } catch (_) {}

  if (!Array.isArray(wallet.transactions)) wallet.transactions = [];
  wallet.transactions.unshift({
    id: `tx_sub_ren_${Date.now()}`,
    type: 'debit',
    category: 'subscription',
    amount,
    method,
    planId: updatedSub.planId,
    planName,
    nextBillingDate: nextBillingDate.toISOString(),
    tenantSlug,
    tenantName,
    description: `Assinatura DevCine Pass: Plano ${planName} (Renovação ${method})`,
    date: now.toISOString()
  });

  try {
    localStorage.setItem(`lexcine_wallet_${clean}`, JSON.stringify(wallet));
  } catch (_) {}

  await syncSubscriptionToSupabase(clean, updatedSub).catch(() => {});
  await syncWalletToSupabase(clean, wallet).catch(() => {});

  return {
    success: true,
    subscription: updatedSub,
    nextBillingDate: nextBillingDate.toISOString(),
    billing: buildRecurringBillingRecord({
      username: clean,
      planId: updatedSub.planId,
      planName,
      amount,
      method,
      lastPaidAt: now.toISOString(),
      nextBillingDate: nextBillingDate.toISOString(),
      tenantSlug,
      tenantName,
      status: 'active'
    })
  };
}

// ==========================================================================
// ESTOQUE DE FILMES DA LOCADORA (DISPONÍVEIS VS INDISPONÍVEIS)
// ==========================================================================

export const DEFAULT_MOVIE_STOCK_COPIES = 5;
const MOVIE_STOCK_RULES_KEY = 'devcine_movie_stock_rules';
const MOVIE_CATALOG_CACHE_KEY = 'devcine_movie_catalog_cache';
const CLOUD_MOVIE_INVENTORY_KEY = '__movie_inventory';

// Estado inicial realista do estoque (admin pode liberar/ajustar qualquer item a qualquer momento)
const DEFAULT_SEEDED_STOCK_RULES = {
  tt15239678: { imdbID: 'tt15239678', title: 'Duna: Parte 2', totalCopies: 5, paused: true },
  tt7286456: { imdbID: 'tt7286456', title: 'Coringa', totalCopies: 4, paused: true },
  tt6263850: { imdbID: 'tt6263850', title: 'Deadpool & Wolverine', totalCopies: 6, paused: true },
  tt15398776: { imdbID: 'tt15398776', title: 'Oppenheimer', totalCopies: 5, paused: true },
  tt0816692: { imdbID: 'tt0816692', title: 'Interestelar', totalCopies: 2, paused: false },
  tt1375666: { imdbID: 'tt1375666', title: 'A Origem (Inception)', totalCopies: 1, paused: false },
  tt0468569: { imdbID: 'tt0468569', title: 'Batman: O Cavaleiro das Trevas', totalCopies: 5, paused: false },
  tt0133093: { imdbID: 'tt0133093', title: 'Matrix', totalCopies: 5, paused: false },
  tt6751668: { imdbID: 'tt6751668', title: 'Parasita', totalCopies: 4, paused: false },
  tt4154796: { imdbID: 'tt4154796', title: 'Vingadores: Ultimato', totalCopies: 6, paused: false }
};

function getSeededDemoActiveRentals() {
  const futureExp = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
  return [
    { id: 'demo_stock_rent_1', username: 'enzo', imdb_id: 'tt0816692', title: 'Interestelar', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_2', username: 'bia', imdb_id: 'tt0816692', title: 'Interestelar', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_3', username: 'james', imdb_id: 'tt1375666', title: 'A Origem (Inception)', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_4', username: 'enzo', imdb_id: 'tt0468569', title: 'Batman: O Cavaleiro das Trevas', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_5', username: 'bia', imdb_id: 'tt0468569', title: 'Batman: O Cavaleiro das Trevas', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_6', username: 'james', imdb_id: 'tt0133093', title: 'Matrix', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_7', username: 'flavioteste', imdb_id: 'tt6751668', title: 'Parasita', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_8', username: 'enzo', imdb_id: 'tt4154796', title: 'Vingadores: Ultimato', status: 'active', expires_at: futureExp },
    { id: 'demo_stock_rent_9', username: 'bia', imdb_id: 'tt4154796', title: 'Vingadores: Ultimato', status: 'active', expires_at: futureExp }
  ];
}

export function normalizeMovieStockKey(imdbId, title = '') {
  const cleanId = String(imdbId || '').trim().toLowerCase();
  if (cleanId && cleanId !== 'n/a') return cleanId;
  const cleanTitle = String(title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return cleanTitle ? `title:${cleanTitle}` : '';
}

export function getMovieStockRulesMap() {
  try {
    const parsed = JSON.parse(localStorage.getItem(MOVIE_STOCK_RULES_KEY) || '{}');
    const saved = parsed && typeof parsed === 'object' ? parsed : {};
    return { ...DEFAULT_SEEDED_STOCK_RULES, ...saved };
  } catch (_) {
    return { ...DEFAULT_SEEDED_STOCK_RULES };
  }
}

function saveMovieStockRulesMapLocal(map) {
  try {
    localStorage.setItem(MOVIE_STOCK_RULES_KEY, JSON.stringify(map || {}));
  } catch (_) {}
}

export function getMovieCatalogCacheMap() {
  try {
    const parsed = JSON.parse(localStorage.getItem(MOVIE_CATALOG_CACHE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

function saveMovieCatalogCacheMapLocal(map) {
  try {
    localStorage.setItem(MOVIE_CATALOG_CACHE_KEY, JSON.stringify(map || {}));
  } catch (_) {}
}

export function addCatalogMoviesToInventoryCache(movies = []) {
  if (!Array.isArray(movies) || movies.length === 0) return;
  const cache = getMovieCatalogCacheMap();
  let changed = false;

  movies.forEach((m) => {
    if (!m) return;
    const imdbID = String(m.imdbID || m.imdb_id || '').trim();
    const title = String(m.Title || m.title || '').trim();
    const key = normalizeMovieStockKey(imdbID, title);
    if (!key || !title) return;
    const existing = cache[key];
    const nextPoster = (m.Poster && m.Poster !== 'N/A' ? m.Poster : (m.poster || existing?.poster || ''));
    const nextGenre = m.Genre || m.genre || existing?.genre || 'Catálogo DevCine';
    const nextYear = m.Year || m.year || existing?.year || '';
    if (!existing || existing.title !== title || (!existing.poster && nextPoster)) {
      cache[key] = {
        imdbID: imdbID || existing?.imdbID || key,
        title,
        year: String(nextYear || ''),
        genre: String(nextGenre || 'Catálogo DevCine'),
        poster: String(nextPoster || '')
      };
      changed = true;
    }
  });

  if (changed) {
    const entries = Object.entries(cache);
    const trimmed = entries.length > 400 ? Object.fromEntries(entries.slice(-400)) : cache;
    saveMovieCatalogCacheMapLocal(trimmed);
  }
}

async function saveMovieInventoryToCloud(rulesMap, catalogMap) {
  try {
    const snapshot = [
      {
        type: 'movie_inventory_snapshot',
        rules: rulesMap || getMovieStockRulesMap(),
        catalog: catalogMap || getMovieCatalogCacheMap(),
        updatedAt: new Date().toISOString()
      }
    ];
    await apiRequest('/api/wallets', {
      method: 'POST',
      body: JSON.stringify({
        username: CLOUD_MOVIE_INVENTORY_KEY,
        balance: 0,
        transactions: snapshot
      })
    });
    return true;
  } catch (_) {
    return false;
  }
}

export async function syncMovieInventoryFromCloud() {
  try {
    const remote = await apiRequest(`/api/wallets/${encodeURIComponent(CLOUD_MOVIE_INVENTORY_KEY)}`);
    let txs = remote?.transactions ?? remote?.transacoes ?? [];
    if (typeof txs === 'string') {
      try { txs = JSON.parse(txs); } catch (_) { txs = []; }
    }
    const snap = Array.isArray(txs) ? txs.find((t) => t && t.type === 'movie_inventory_snapshot') : null;
    if (!snap) return false;

    if (snap.rules && typeof snap.rules === 'object') {
      const mergedRules = { ...getMovieStockRulesMap(), ...snap.rules };
      saveMovieStockRulesMapLocal(mergedRules);
    }
    if (snap.catalog && typeof snap.catalog === 'object') {
      const mergedCat = { ...getMovieCatalogCacheMap(), ...snap.catalog };
      saveMovieCatalogCacheMapLocal(mergedCat);
    }
    return true;
  } catch (_) {
    return false;
  }
}

function collectActiveRentalsList(overrideRentals = null) {
  const rentalMap = new Map();
  const upsertItem = (r) => {
    if (!r) return;
    const id = r.id || `${r.username || ''}:${r.imdb_id || r.imdbID || r.title || ''}`;
    rentalMap.set(id, r);
  };

  getSeededDemoActiveRentals().forEach(upsertItem);

  if (Array.isArray(overrideRentals)) {
    overrideRentals.forEach(upsertItem);
  } else {
    try {
      const globalLog = JSON.parse(localStorage.getItem('lexcine_global_rentals_log') || '[]');
      if (Array.isArray(globalLog)) globalLog.forEach(upsertItem);
    } catch (_) {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('lexcine_rentals_')) continue;
        const list = JSON.parse(localStorage.getItem(k) || '[]');
        if (Array.isArray(list)) list.forEach(upsertItem);
      }
    } catch (_) {}
  }

  return Array.from(rentalMap.values()).filter((r) => {
    if (!r || r.status !== 'active') return false;
    const exp = r.expires_at ? new Date(r.expires_at).getTime() : Infinity;
    return !Number.isFinite(exp) || Date.now() <= exp;
  });
}

function buildActiveRentalsCountMap(overrideRentals = null) {
  const active = collectActiveRentalsList(overrideRentals);
  const byId = new Map();
  const byTitle = new Map();

  active.forEach((r) => {
    const idKey = normalizeMovieStockKey(r.imdb_id || r.imdbID, '');
    const titleKey = normalizeMovieStockKey('', r.title || r.Title);
    if (idKey) byId.set(idKey, (byId.get(idKey) || 0) + 1);
    if (titleKey) byTitle.set(titleKey, (byTitle.get(titleKey) || 0) + 1);
  });

  return { byId, byTitle };
}

function isRealPosterUrl(url) {
  return Boolean(url && url !== 'N/A' && !String(url).includes('popcorn_soda'));
}

function computeMovieStockState(meta, rule, activeCountMap) {
  const key = normalizeMovieStockKey(meta.imdbID, meta.title);
  const idKey = normalizeMovieStockKey(meta.imdbID, '');
  const titleKey = normalizeMovieStockKey('', meta.title);
  const rentedById = idKey ? (activeCountMap.byId.get(idKey) || 0) : 0;
  const rentedByTitle = titleKey ? (activeCountMap.byTitle.get(titleKey) || 0) : 0;
  const rentedCount = Math.max(rentedById, rentedByTitle);

  const totalCopies = rule && rule.totalCopies !== undefined
    ? Math.max(0, Number(rule.totalCopies) || 0)
    : DEFAULT_MOVIE_STOCK_COPIES;
  const paused = Boolean(rule?.paused);
  const availableCount = paused ? 0 : Math.max(0, totalCopies - rentedCount);
  const isAvailable = !paused && availableCount > 0;
  const resolvedPoster = isRealPosterUrl(meta.poster)
    ? meta.poster
    : (isRealPosterUrl(rule?.poster) ? rule.poster : 'assets/images/popcorn_soda.jpg');

  return {
    key,
    imdbID: meta.imdbID || rule?.imdbID || key,
    title: meta.title || rule?.title || 'Filme sem título',
    year: meta.year || rule?.year || '',
    genre: meta.genre || rule?.genre || 'Catálogo DevCine',
    poster: resolvedPoster,
    totalCopies,
    rentedCount,
    availableCount,
    paused,
    isAvailable,
    status: paused || totalCopies === 0 ? 'paused' : (availableCount > 0 ? 'available' : 'out_of_stock'),
    updatedAt: rule?.updatedAt || null
  };
}

export function getMovieStockItem(imdbId, title = '', overrideRentals = null) {
  const rulesMap = getMovieStockRulesMap();
  const catMap = getMovieCatalogCacheMap();
  const idKey = normalizeMovieStockKey(imdbId, '');
  const titleKey = normalizeMovieStockKey('', title);

  const rule = (idKey && rulesMap[idKey]) || (titleKey && rulesMap[titleKey]) || null;
  const catMeta = (idKey && catMap[idKey]) || (titleKey && catMap[titleKey]) || null;
  const recMatch = RECOMMENDER_MOVIES.find(
    (m) => (idKey && m.imdbID.toLowerCase() === idKey) || (titleKey && normalizeMovieStockKey('', m.title) === titleKey)
  );

  const meta = {
    imdbID: imdbId || recMatch?.imdbID || catMeta?.imdbID || idKey || titleKey,
    title: title || recMatch?.title || catMeta?.title || 'Filme sem título',
    year: recMatch?.year || catMeta?.year || '',
    genre: recMatch?.genre || catMeta?.genre || 'Catálogo DevCine',
    poster: recMatch?.poster || catMeta?.poster || ''
  };

  const countMap = buildActiveRentalsCountMap(overrideRentals);
  return computeMovieStockState(meta, rule, countMap);
}

export function buildMovieStockCatalog(overrideRentals = null) {
  const rulesMap = getMovieStockRulesMap();
  const catMap = getMovieCatalogCacheMap();
  const activeCountMap = buildActiveRentalsCountMap(overrideRentals);
  const itemsByKey = new Map();

  const registerItem = (rawMeta) => {
    const key = normalizeMovieStockKey(rawMeta.imdbID, rawMeta.title);
    if (!key) return;
    const prev = itemsByKey.get(key) || {};
    itemsByKey.set(key, {
      imdbID: rawMeta.imdbID || prev.imdbID || key,
      title: rawMeta.title || prev.title || 'Filme sem título',
      year: rawMeta.year || prev.year || '',
      genre: rawMeta.genre || prev.genre || 'Catálogo DevCine',
      poster: isRealPosterUrl(rawMeta.poster) ? rawMeta.poster : (isRealPosterUrl(prev.poster) ? prev.poster : '')
    });
  };

  // 1. Catálogo completo oficial do sistema (204 títulos: filmes e séries)
  SYSTEM_CATALOG_MOVIES.forEach((m) => {
    registerItem({
      imdbID: m.imdbID,
      title: m.title,
      year: m.year,
      genre: m.genre,
      poster: m.poster
    });
  });

  // 2. Filmes curados padrão (garante mesclagem completa caso algum item extra exista)
  RECOMMENDER_MOVIES.forEach((m) => {
    registerItem({
      imdbID: m.imdbID,
      title: m.title,
      year: m.year,
      genre: m.genre,
      poster: m.poster
    });
  });

  // 2. Filmes carregados do catálogo OMDb
  Object.values(catMap).forEach((m) => registerItem(m));

  // 3. Regras personalizadas salvas manualmente no estoque
  Object.values(rulesMap).forEach((r) => registerItem(r));

  // 4. Filmes provenientes de locações registradas
  collectActiveRentalsList(overrideRentals).forEach((r) => {
    registerItem({
      imdbID: r.imdb_id || r.imdbID,
      title: r.title || r.Title,
      year: r.year || r.Year,
      genre: r.genre || r.Genre,
      poster: r.poster || r.Poster
    });
  });

  const items = Array.from(itemsByKey.values())
    .map((meta) => {
      const idKey = normalizeMovieStockKey(meta.imdbID, '');
      const titleKey = normalizeMovieStockKey('', meta.title);
      const rule = (idKey && rulesMap[idKey]) || (titleKey && rulesMap[titleKey]) || null;
      return computeMovieStockState(meta, rule, activeCountMap);
    })
    .sort((a, b) => {
      if (a.isAvailable !== b.isAvailable) return a.isAvailable ? 1 : -1;
      if (b.rentedCount !== a.rentedCount) return b.rentedCount - a.rentedCount;
      return a.title.localeCompare(b.title, 'pt-BR');
    });

  const summary = {
    totalTitles: items.length,
    availableTitles: items.filter((i) => i.isAvailable).length,
    unavailableTitles: items.filter((i) => !i.isAvailable).length,
    pausedTitles: items.filter((i) => i.paused || i.totalCopies === 0).length,
    outOfStockTitles: items.filter((i) => !i.paused && i.totalCopies > 0 && i.availableCount === 0).length,
    totalCopies: items.reduce((acc, i) => acc + i.totalCopies, 0),
    rentedCopies: items.reduce((acc, i) => acc + i.rentedCount, 0),
    availableCopies: items.reduce((acc, i) => acc + i.availableCount, 0)
  };

  return { items, summary };
}

export async function updateMovieStockRule(movieMeta, patch = {}, overrideRentals = null) {
  const key = normalizeMovieStockKey(movieMeta?.imdbID, movieMeta?.title);
  if (!key) {
    return { success: false, message: 'Filme inválido para atualização de estoque.' };
  }

  const rulesMap = getMovieStockRulesMap();
  const existing = rulesMap[key] || {};
  const nextCopies = patch.totalCopies !== undefined
    ? Math.max(0, Math.min(999, Number(patch.totalCopies) || 0))
    : (existing.totalCopies !== undefined ? existing.totalCopies : DEFAULT_MOVIE_STOCK_COPIES);
  const nextPaused = patch.paused !== undefined ? Boolean(patch.paused) : Boolean(existing.paused);

  rulesMap[key] = {
    imdbID: movieMeta.imdbID || existing.imdbID || key,
    title: movieMeta.title || existing.title || 'Filme sem título',
    year: movieMeta.year || existing.year || '',
    genre: movieMeta.genre || existing.genre || 'Catálogo DevCine',
    poster: movieMeta.poster || existing.poster || '',
    totalCopies: nextCopies,
    paused: nextPaused,
    updatedAt: new Date().toISOString(),
    updatedBy: patch.adminUser?.username || '@superadmin'
  };

  saveMovieStockRulesMapLocal(rulesMap);
  const cloudSynced = await saveMovieInventoryToCloud(rulesMap, getMovieCatalogCacheMap());

  return {
    success: true,
    cloudSynced,
    item: getMovieStockItem(rulesMap[key].imdbID, rulesMap[key].title, overrideRentals)
  };
}

export async function addCustomMovieToStock({ title, genre = 'Catálogo DevCine', year = '', imdbID = '', totalCopies = 5, paused = false, poster = '' }, adminUser = null) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) {
    return { success: false, message: 'Informe o título do filme para cadastrar no estoque.' };
  }
  const cleanId = String(imdbID || '').trim() || `custom_${normalizeMovieStockKey('', cleanTitle).replace(/^title:/, '')}`;
  const key = normalizeMovieStockKey(cleanId, cleanTitle);

  const catalogMap = getMovieCatalogCacheMap();
  catalogMap[key] = {
    imdbID: cleanId,
    title: cleanTitle,
    year: String(year || new Date().getFullYear()),
    genre: String(genre || 'Catálogo DevCine'),
    poster: String(poster || 'assets/images/popcorn_soda.jpg')
  };
  saveMovieCatalogCacheMapLocal(catalogMap);

  return updateMovieStockRule(catalogMap[key], {
    totalCopies: Math.max(0, Number(totalCopies) || 0),
    paused: Boolean(paused),
    adminUser
  });
}

export async function getMovieStockCatalogAsync(overrideRentals = null) {
  await syncMovieInventoryFromCloud().catch(() => {});
  return buildMovieStockCatalog(overrideRentals);
}

