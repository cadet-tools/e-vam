'use strict';
(() => {
  const canNotify = () => isSecureContext && 'Notification' in window && 'serviceWorker' in navigator && 'caches' in window;
  const alertText = {
    notifications: 'E-VAM ir jauns paziņojums.',
    chat: 'E-VAM ir jauna čata ziņa.',
    test: 'E-VAM ierīces paziņojumi darbojas.'
  };
  function create(account, openPage) {
    const preferenceKey = 'evam-device-notifications:' + account;
    const scope = new URL('./', location.href).href;
    const stateUrl = new URL('__evam_device_state', scope);
    const cacheName = 'evam-device-state:' + scope;
    const publicKey = window.EVAM_CONFIG?.pushPublicKey || '';
    const pushConfigured = Boolean(window.EVAM_communications && /^[A-Za-z0-9_-]{80,100}$/.test(publicKey));
    let enabled = false, background = false, busy = false, message = '', registration, pushEndpoint = '';
    try { enabled = localStorage.getItem(preferenceKey) === '1'; } catch {}

    const allowed = () => canNotify() && Notification.permission === 'granted';
    async function setWorkerState(active) {
      const cache = await caches.open(cacheName);
      await cache.put(stateUrl, new Response(JSON.stringify({account, active}), {headers: {'Content-Type': 'application/json'}}));
    }
    function savePreference(value) {
      enabled = value;
      try { localStorage.setItem(preferenceKey, value ? '1' : '0'); } catch {}
    }
    function paint() {
      const toggle = document.getElementById('enableDeviceNotifications');
      if (!toggle) return;
      toggle.checked = enabled && allowed();
      toggle.disabled = busy || !canNotify() || Notification.permission === 'denied';
      const test = document.getElementById('testDeviceNotification');
      test.disabled = busy || !toggle.checked;
      document.getElementById('deviceNotificationStatus').textContent = message || (
        !canNotify() ? 'Šajā skatā sistēmas paziņojumi nav pieejami. iPhone un iPad ierīcē atver E-VAM no sākuma ekrāna.' :
        Notification.permission === 'denied' ? 'Paziņojumi ir bloķēti. Tos var atļaut pārlūka vai ierīces iestatījumos.' :
        !toggle.checked ? 'Paziņojumi šajā ierīcē ir izslēgti.' :
        background ? 'Šī ierīce var saņemt paziņojumus arī tad, kad E-VAM ir aizvērts.' :
        'Paziņojumi darbojas, kamēr E-VAM ir atvērts. Saņemšanai aizvērtā lietotnē jāpieslēdz Web Push.');
    }
    async function connect() {
      registration = await navigator.serviceWorker.register('./notification-worker.js', {scope});
      registration = await navigator.serviceWorker.ready;
      await setWorkerState(true);
      if (!pushConfigured || !registration.pushManager) return;
      const padded = publicKey.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(publicKey.length / 4) * 4, '=');
      const applicationServerKey = Uint8Array.from(atob(padded), char => char.charCodeAt(0));
      let subscription = await registration.pushManager.getSubscription();
      const registeredKey = subscription?.options?.applicationServerKey;
      if (registeredKey && new Uint8Array(registeredKey).some((byte, i) => byte !== applicationServerKey[i])) {
        await subscription.unsubscribe();
        subscription = null;
      }
      if (!subscription) subscription = await registration.pushManager.subscribe({userVisibleOnly: true, applicationServerKey});
      const result = await window.EVAM_communications('deviceSubscribe', {subscription: subscription.toJSON()});
      if (!result.ok) throw Error(result.error);
      pushEndpoint = subscription.endpoint;
      background = true;
    }
    async function disconnect(preservePreference = false) {
      background = false;
      pushEndpoint = '';
      if (!preservePreference) savePreference(false);
      if (!canNotify()) return;
      // Deactivate this account locally before attempting to detach its endpoint.
      await setWorkerState(false).catch(() => {});
      const current = registration || await navigator.serviceWorker.getRegistration(scope);
      const subscription = await current?.pushManager?.getSubscription();
      if (!subscription) return;
      const detached = subscription.unsubscribe().catch(() => {});
      if (pushConfigured) {
        const removal = window.EVAM_communications('deviceUnsubscribe', {endpoint: subscription.endpoint}).catch(() => {});
        await Promise.race([Promise.allSettled([detached, removal]), new Promise(resolve => setTimeout(resolve, 1800))]);
      } else {
        await detached;
      }
    }
    async function show(kind, tag) {
      if (!allowed() || !enabled || !registration) return;
      await registration.showNotification('E-VAM', {
        body: alertText[kind], icon: new URL('icon-192.png', scope).href,
        tag: String(tag), data: {kind}
      });
    }
    function bind() {
      const toggle = document.getElementById('enableDeviceNotifications');
      if (!toggle) return;
      paint();
      toggle.onchange = async () => {
        busy = true;
        message = '';
        const activate = toggle.checked;
        toggle.disabled = true;
        try {
          if (activate) {
            // Request the browser's permission while the user gesture is still active.
            const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
            if (permission !== 'granted') { savePreference(false); return; }
            savePreference(true);
            try { await connect(); }
            catch {
              if (!registration?.active) savePreference(false);
              throw Error(enabled ? 'Web Push neizdevās pieslēgt. Paziņojumi darbojas, kamēr E-VAM ir atvērts.' : 'Ierīces paziņojumus neizdevās ieslēgt.');
            }
          } else await disconnect();
        } catch (error) { message = error.message; }
        finally { busy = false; paint(); }
      };
      document.getElementById('testDeviceNotification').onclick = async () => {
        if (busy) return;
        busy = true;
        paint();
        try {
          if (background) {
            const result = await window.EVAM_communications('deviceTest', {endpoint: pushEndpoint});
            if (!result.ok) throw Error(result.error);
            message = 'Web Push tests ir rindā. Vari aizvērt E-VAM un sagaidīt paziņojumu.';
          } else {
            await show('test', 'evam-test');
            message = 'Parādīts šīs ierīces testa paziņojums. Web Push vēl nav pieslēgts.';
          }
        } catch (error) { message = error.message || 'Testa paziņojumu neizdevās nosūtīt.'; }
        finally { busy = false; paint(); }
      };
    }
    if (canNotify()) {
      navigator.serviceWorker.addEventListener('message', event => {
        if (event.data?.type === 'evam-device-notice') openPage(event.data.kind);
      });
      if (enabled && allowed()) {
        busy = true;
        connect().catch(() => { message = 'Fona paziņojumus vēl nevar pieslēgt.'; }).finally(() => { busy = false; paint(); });
      } else {
        // Clear any previous account's local device routing on a shared browser.
        setWorkerState(false).catch(() => {});
      }
    }
    window.addEventListener('focus', paint);
    return {
      bind, disconnect, needsPolling: () => enabled && allowed() && !background,
      notify(kind, tag) { if (!background) show(kind, tag).catch(() => {}); }
    };
  }
  window.EVAM_deviceNotifications = {create};
})();
