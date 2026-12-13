import { useCallback, useEffect, useState } from 'react';
import GroupApp from './GroupApp';
import { api, ApiError, type User } from './lib/api';
import { forgetUser, healAccount, lastUser, recoverGuest, rememberOwned, rememberUser } from './lib/recover';
import { AuthPage } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { Landing } from './pages/Landing';
import { Parkho } from './pages/Parkho';
import { InvitePage } from './pages/InvitePage';
import { SandboxDashboard } from './pages/SandboxDashboard';
import { getDeviceLang } from './lib/prefs';
import { startTrial } from './lib/trial';

/** Hash routes, so the same build works from Docker, a static host or a phone's home screen. */
function useRoute(): [string, (to: string) => void] {
  const read = () => window.location.hash.replace(/^#/, '').split('?')[0] || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((to: string) => { window.location.hash = to; }, []);
  return [route, go];
}

export default function App() {
  const [route, go] = useRoute();
  // undefined = still checking; null = signed out.
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    (async () => {
      try {
        const { user: me } = await api.me();
        await healAccount(me);
        setUser(me);
      } catch (e) {
        // No signal: open as the account this phone used last, so its meetings still work offline.
        if (e instanceof ApiError && e.status === 0) { setUser(lastUser()); return; }
        // The server no longer knows this session (it restarted empty). A guest trial comes back by itself.
        const guest = await recoverGuest().catch(() => null);
        if (guest) await healAccount(guest);
        setUser(guest);
      }
    })();
  }, []);

  const signedIn = async (u: User) => {
    await healAccount(u);
    setUser(u);
  };

  /** One click: guest account, filled group, straight into the meeting with the guided tour. */
  const trial = async () => {
    const r = await startTrial(getDeviceLang());
    rememberUser(r.user);
    rememberOwned(r.user, [r.groupId]);
    setUser(r.user);
    go(`/g/${r.groupId}?tour=1`);
  };

  const logout = async () => {
    await api.logout().catch(() => {});
    forgetUser();
    setUser(null);
    go('/');
  };

  const needsLogin = route === '/groups' || route.startsWith('/g/');
  useEffect(() => {
    if (user === null && needsLogin) go('/login');
    if (user && (route === '/login' || route === '/signup')) go('/groups');
  }, [user, route, needsLogin, go]);

  // A member's personal invite link: opens before she has an account.
  const invite = /^\/invite\/([A-Za-z0-9]{8})$/.exec(route);
  if (invite) return <InvitePage code={invite[1].toUpperCase()} user={user} onUser={setUser} go={go} />;

  // Anyone can try to break the engine here: a sample group in memory, never saved.
  if (route === '/parkho') return <Parkho go={go} />;
  // The LokOS-style sandbox dashboard: a SIMULATION, labelled as one on every screen.
  if (route === '/lokos-sandbox') return <SandboxDashboard user={user} go={go} />;
  if (route === '/demo') return <GroupApp key="demo" options={{ storageKey: 'app' }} onExit={() => go(user ? '/groups' : '/')} />;

  const group = /^\/g\/([\w-]+)$/.exec(route);
  if (group && user) {
    const id = group[1];
    const tour = window.location.hash.includes('tour=1');
    return <GroupApp key={id} options={{ storageKey: `g:${id}`, remoteId: id }} onExit={() => go('/groups')} startTour={tour} />;
  }
  if (route === '/groups' && user) return <Dashboard user={user} go={go} onLogout={logout} onUser={(u) => { rememberUser(u); setUser(u); }} />;
  if ((route === '/login' || route === '/signup') && user === null) {
    return <AuthPage mode={route === '/signup' ? 'signup' : 'login'} go={go} onSignedIn={(u) => { void signedIn(u).then(() => go('/groups')); }} onTrial={trial} />;
  }
  if (needsLogin || user === undefined) {
    return (
      <div className="cloth grid min-h-screen place-items-center">
        <p className="font-display text-4xl text-patra">बोलता खाता</p>
      </div>
    );
  }
  return <Landing user={user} go={go} onTrial={trial} />;
}
