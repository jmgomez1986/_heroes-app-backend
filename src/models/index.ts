// Registro central de modelos. Al importarse este archivo al arrancar,
// Mongoose compila TODOS los schemas y asegura sus colecciones e índices
// (autoIndex), aunque todavía no exista un router que los consuma.
export { Hero } from './Hero';
export { User } from './User';
