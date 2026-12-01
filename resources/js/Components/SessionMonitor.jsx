import { router, usePage } from '@inertiajs/react';
import { useEffect, useRef } from 'react';

/**
 * Periodically verifies the active session so a user kicked by Super Admin
 * is redirected to /login immediately without requiring a click or manual refresh.
 */
export default function SessionMonitor({ intervalMs = 4000 }) {
    const { auth } = usePage().props;
    const userId = auth?.user?.id;
    const isLoggingOutRef = useRef(false);
    const isRedirectingRef = useRef(false);

    useEffect(() => {
        if (!userId) return undefined;

        let active = true;
        let controller = null;

        const removeStartListener = router.on('start', (event) => {
            const path = event?.detail?.visit?.url?.pathname || '';
            if (path.endsWith('/logout') || path.endsWith('/impersonate-leave')) {
                isLoggingOutRef.current = true;
            }
        });

        const checkSession = async () => {
            if (!active || isLoggingOutRef.current || isRedirectingRef.current) {
                return;
            }

            if (controller) {
                controller.abort();
            }
            controller = new AbortController();

            try {
                const url = `${route('session.heartbeat')}?uid=${encodeURIComponent(userId)}`;
                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    credentials: 'same-origin',
                    cache: 'no-store',
                    signal: controller.signal,
                });

                if (!active || isLoggingOutRef.current || isRedirectingRef.current) {
                    return;
                }

                if (response.status === 401 || response.status === 419) {
                    let payload = null;
                    try {
                        payload = await response.json();
                    } catch {
                        payload = null;
                    }
                    isRedirectingRef.current = true;
                    const target = payload?.forced_logout ? '/login?forced_logout=1' : '/login';
                    window.location.replace(target);
                    return;
                }

                if (response.redirected && response.url?.includes('/login')) {
                    isRedirectingRef.current = true;
                    window.location.replace('/login?forced_logout=1');
                }
            } catch {
                // Ignore transient network disconnects or aborted requests
            }
        };

        const handleVisibilityChange = () => {
            if (typeof document !== 'undefined' && !document.hidden) {
                checkSession();
            }
        };

        const handleFocus = () => {
            checkSession();
        };

        const timerId = window.setInterval(checkSession, intervalMs);
        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            active = false;
            window.clearInterval(timerId);
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            removeStartListener();
            if (controller) {
                controller.abort();
            }
        };
    }, [userId, intervalMs]);

    return null;
}
