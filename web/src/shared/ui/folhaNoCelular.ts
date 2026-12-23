/** No celular, sobe de baixo ocupando a largura, como as folhas do iOS; do sm em diante, fica no meio com a largura pedida. */
export const folhaNoCelular = (largura: 'sm:max-w-lg' | 'sm:max-w-xl' | 'sm:max-w-2xl' | 'sm:max-w-4xl') =>
  `mx-0 mt-auto mb-0 max-h-[90dvh] w-full max-w-none rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)] sm:m-auto sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:rounded-2xl sm:border sm:pb-0 ${largura}`
