import './styles/variables.css';
import './styles/base.css';
import './styles/profile.css';
import './styles/games.css';
import './styles/memory.css';
import './styles/gift.css';
import { createHeader } from './ui/header';
import { initBackground } from './ui/background';
import { initToasts } from './ui/toast';
import { createRouter } from './router';
import { sound } from './audio/soundEngine';
import { bgm } from './audio/bgm';
import { site } from './config/content';

document.title = site.title;

const unlockAudio = (): void => {
  sound.unlock();
  bgm.unlock();
};
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

const app = document.getElementById('app') as HTMLElement;
const header = createHeader();
const screenRoot = document.createElement('div');
screenRoot.id = 'screen';
app.append(header.el, screenRoot);

initBackground();
initToasts();
createRouter(screenRoot, header).go('hub');
