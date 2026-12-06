import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';
import SubmitAlert from './components/SubmitAlert';

if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle(
        'compact-ui',
        window.localStorage.getItem('ruang-aset-compact') === 'true',
    );
}

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#F53003',
    },
    withApp: (app) => (
        <>
            {app}
            <SubmitAlert />
        </>
    ),
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
