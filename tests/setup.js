/* odia · testes: liga o modo de teste antes do app carregar.
   o app passa a usar a chave "odia-teste" e nunca encosta na chave "odia", onde ficam os dados de verdade.
   o relógio fica nas mãos dos testes: Date.now() devolve window.__now. */
'use strict';
window.__ODIA_TEST__ = true;
window.__realBefore = (function () { try { return localStorage.getItem('odia'); } catch (e) { return null; } })();
try { Object.keys(localStorage).forEach((k) => { if (k.indexOf('odia-teste') === 0) localStorage.removeItem(k); }); } catch (e) { /* ok */ }
window.__now = new Date(2026, 11, 7, 12, 0).getTime();
Date.now = () => window.__now;
