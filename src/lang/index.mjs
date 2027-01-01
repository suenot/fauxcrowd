import en from './en.mjs';
import ru from './ru.mjs';
const all = { en, ru };
export const words = l => all[l] ?? en;
