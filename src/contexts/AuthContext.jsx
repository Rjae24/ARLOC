import { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext({});

function computeSubscriptionState(empresa) {
  if (!empresa) {
    return { diasParaVencer: null, subscriptionStatus: 'al_dia', isReadOnly: false };
  }
  if (empresa.es_beta_publica) {
    return { diasParaVencer: 999, subscriptionStatus: 'al_dia', isReadOnly: false };
  }
  if (empresa.estado === 'suspendido') {
    return { diasParaVencer: -999, subscriptionStatus: 'suspendido', isReadOnly: true };
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vence = new Date(`${empresa.fecha_vencimiento}T00:00:00`);
  const diasParaVencer = Math.floor((vence.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));

  if (diasParaVencer < -3) {
    return { diasParaVencer, subscriptionStatus: 'solo_lectura', isReadOnly: true };
  }
  if (diasParaVencer < 0) {
    return { diasParaVencer, subscriptionStatus: 'gracia', isReadOnly: false };
  }
  if (diasParaVencer <= 5) {
    return { diasParaVencer, subscriptionStatus: 'aviso_5_dias', isReadOnly: false };
  }
  return { diasParaVencer, subscriptionStatus: 'al_dia', isReadOnly: false };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const initializedRef = useRef(false);

  const fetchProfile = useCallback(async (userId) => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('*, empresas(*, planes(*))')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('Profile fetch warning:', error.message);
        setProfile(null);
      } else if (data && data.activo === false) {
        await supabase.auth.signOut();
        setUser(null);
        setProfile(null);
        return null;
      } else {
        setProfile(data);
      }
      return data;
    } catch (error) {
      console.error('Error fetching profile:', error);
      setProfile(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        fetchProfile(currentUser.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        const currentUser = session?.user ?? null;
        setUser(currentUser);

        if (currentUser) {
          fetchProfile(currentUser.id);
        } else if (event === 'SIGNED_OUT') {
          setProfile(null);
          setLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  async function signIn(email, password) {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;

      if (data?.user?.id) {
        setUser(data.user);
        const { data: profileData } = await supabase
          .from('usuarios')
          .select('*, empresas(*, planes(*))')
          .eq('id', data.user.id)
          .maybeSingle();

        if (profileData && profileData.activo === false) {
          await supabase.auth.signOut();
          setUser(null);
          setProfile(null);
          throw new Error('Usuario desactivado. Contacte al administrador del sistema.');
        }

        setProfile(profileData || null);
        return { ...data, profile: profileData || null };
      }

      return data;
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    try {
      localStorage.removeItem('arluc_empresa_config');
      localStorage.removeItem('arluc_cxc_config');
      localStorage.removeItem('arluc_cxc_abonos');
    } catch {
      // ignore storage errors
    }
    setUser(null);
    setProfile(null);
  }

  async function createUser(email, password, nombreCompleto, rol) {
    const { data, error } = await supabase.functions.invoke('manage-employee', {
      body: {
        action: 'create_employee',
        email,
        password,
        nombre_completo: nombreCompleto,
        rol,
      },
    });
    if (error) throw new Error(error.message || 'Error al crear usuario');
    if (data?.error) throw new Error(data.error);
    return data;
  }

  async function updatePassword(newPassword) {
    const { error: authErr } = await supabase.auth.updateUser({ password: newPassword });
    if (authErr) throw authErr;
    if (user?.id) {
      await supabase
        .from('usuarios')
        .update({ debe_cambiar_clave: false })
        .eq('id', user.id);
      await fetchProfile(user.id);
    }
  }

  const empresa = profile?.empresas || null;
  const plan = empresa?.planes || null;
  const isSuperAdmin = Boolean(profile?.es_superadmin);
  const isAdmin = profile?.rol === 'admin';
  const isEncargado = profile?.rol === 'encargado';
  const isVendedor = profile?.rol === 'vendedor';
  const canManageBusiness = isAdmin || isEncargado;

  const { diasParaVencer, subscriptionStatus, isReadOnly } = useMemo(
    () => computeSubscriptionState(empresa),
    [empresa],
  );

  const hasModule = useCallback((mod) => {
    // Contabilidad permanece oculta hasta su lanzamiento oficial
    if (mod === 'contabilidad') return false;
    const modulos = Array.isArray(plan?.modulos) ? plan.modulos : [];
    return modulos.includes(mod);
  }, [plan]);

  const value = {
    user,
    profile,
    empresa,
    plan,
    loading,
    isSuperAdmin,
    isAdmin,
    isEncargado,
    isVendedor,
    canManageBusiness,
    diasParaVencer,
    subscriptionStatus,
    isReadOnly,
    hasModule,
    signIn,
    signOut,
    createUser,
    updatePassword,
    refreshProfile: () => user && fetchProfile(user.id),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
