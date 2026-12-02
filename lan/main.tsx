import {createRoot} from 'react-dom/client';
import App from '../App';
import LanApp from './LanApp';
import './base.css';

const onLan = new URLSearchParams(location.search).has('lan');
createRoot(document.getElementById('root')!).render(
  <div style={{position: 'relative', width: '100%', height: '100dvh', overflow: 'hidden'}}>
    {onLan ? <LanApp /> : <App lanHref="/?lan=1" />}
  </div>,
);
