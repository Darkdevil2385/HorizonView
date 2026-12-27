import '@fontsource-variable/manrope/wght.css';
import './app.css';
import { addAPIProvider } from '@iconify/svelte';
import { mount } from 'svelte';
import App from './App.svelte';
import { app } from './lib/app.svelte';
import { install } from './lib/install.svelte';
import { trouble } from './lib/trouble/trouble.svelte';
import Trouble from './shell/Trouble.svelte';

// Symbole kommen vom eigenen Server, nicht aus dem Internet
addAPIProvider('', { resources: [location.origin], path: `${location.pathname.replace(/[^/]*$/, '')}hv/icons/` });

install.start();
trouble.start();
// Eigenes Element: bleibt auch, wenn die Seite selbst nicht aufgeht
mount(Trouble, { target: document.body });
mount(App, { target: document.getElementById('app')! });
app.start().catch((e) => {
	app.failed = e.message || 'HorizonView antwortet nicht';
	trouble.note(e, 'Start');
});
