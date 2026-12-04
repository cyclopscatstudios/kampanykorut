import "fake-indexeddb/auto";
import "reflect-metadata";
import "../di/container";
import "@logic/i18n/i18n";

window.matchMedia ??= (query: string) =>
    ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => { },
        removeEventListener: () => { },
        addListener: () => { },
        removeListener: () => { },
        dispatchEvent: () => false,
    }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => { };
