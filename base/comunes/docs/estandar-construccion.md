# Estándar de construcción
1. Haz exactamente lo que se pide. Si ves algo más que se podría hacer, coméntalo en una frase en la PR, pero no lo hagas.
2. Lo más simple que funcione. Antes de añadir una tabla, una pantalla o una opción, mira si se puede hacer con lo que ya hay.
3. Nada por si acaso: ni campos, ni pantallas, ni ajustes para algo que quizá haga falta algún día.
4. Usa los componentes de shadcn y Tailwind tal como vienen. No crees componentes propios si ya existe uno, ni metas otra librería de componentes. Carbon solo sirve como reglas de tablas y formularios, a través de docs/guia.md.
5. Cada cambio es pequeño y se puede probar solo.
6. Lo que ya funciona no se toca, salvo que se pida.
7. Base de datos con pocas tablas y nombres claros. Cada tabla lleva seguridad por filas (RLS) desde el primer día.
8. Los secretos van en Supabase, nunca en el código.
9. El código vive en GitHub y Lovable publica. Solo hay una versión de la verdad.
10. Mejor borrar que acumular: lo que deja de usarse se quita.
11. Lo visual sigue docs/guia.md (uso común) y docs/diseno.md (identidad de la app), y nada más.
12. Algo está hecho cuando se ha probado en la app publicada, no cuando compila.
13. Si el cambio sustituye una regla, busca antes las pruebas y los datos de ejemplo que fijan la vieja (`git grep`), pásalos a la nueva en la misma PR y di cuáles en «## Prueba». Si falla una prueba que no habla de esa regla, es un fallo del cambio: se arregla el código, no la prueba.
