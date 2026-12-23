import { useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { Arquitetura } from '../modules/architecture'
import { Cabecalho, Rodape } from '../modules/landing'
import { PoliticaDePrivacidade } from '../modules/privacy'
import { LayoutDoDashboard } from './dashboard/LayoutDoDashboard'
import { CartaoDeCredito, Categorias, Evolucao, Investimentos, Perfil, Relatorio, Retrospectiva, Transacoes, VisaoGeral } from './dashboard/Secoes'
import { Objetivos } from './dashboard/Objetivos'
import { PaginaDeEntrada } from './PaginaDeEntrada'
import { PaginaDeTeste } from './PaginaDeTeste'
import { PaginaInicial } from './PaginaInicial'
import { ProvedorDoResultado } from './resultado'

export function App() {
  return (
    <ProvedorDoResultado>
      <RolarAoTrocarDePagina />
      <Routes>
        <Route element={<LayoutDoSite />}>
          <Route path="/" element={<PaginaInicial />} />
          <Route path="/testar" element={<PaginaDeTeste />} />
          <Route path="/privacidade" element={<PoliticaDePrivacidade />} />
          <Route path="/arquitetura" element={<Arquitetura />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
        <Route path="/dashboard" element={<LayoutDoDashboard modo="demonstracao" />}>
          {secoes}
        </Route>
        <Route path="/entrar" element={<PaginaDeEntrada />} />
        <Route path="/painel" element={<LayoutDoDashboard modo="admin" />}>
          {secoes}
          <Route path="cartao" element={<CartaoDeCredito />} />
          <Route path="objetivos" element={<Objetivos />} />
          <Route path="perfil" element={<Perfil />} />
        </Route>
        <Route path="/admin/*" element={<EnderecoAntigo />} />
      </Routes>
    </ProvedorDoResultado>
  )
}

const secoes = (
  <>
    <Route index element={<VisaoGeral />} />
    <Route path="evolucao" element={<Evolucao />} />
    <Route path="retrospectiva" element={<Retrospectiva />} />
    <Route path="transacoes" element={<Transacoes />} />
    <Route path="categorias" element={<Categorias />} />
    <Route path="investimentos" element={<Investimentos />} />
    <Route path="relatorio" element={<Relatorio />} />
  </>
)

function LayoutDoSite() {
  return (
    <>
      <Cabecalho />
      <main>
        <Outlet />
      </main>
      <Rodape />
    </>
  )
}

// Página nova começa do topo. Com âncora (/#exemplo), rola até a seção depois de ela existir:
// o navegador sozinho procura a âncora antes de o React desenhar a página e não acha.
function RolarAoTrocarDePagina() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
    else window.scrollTo({ top: 0 })
  }, [pathname, hash])
  return null
}

/** A conta morava em /admin: links e favoritos antigos vão para o endereço novo, com a seção e a busca. */
function EnderecoAntigo() {
  const { pathname, search } = useLocation()
  const resto = pathname.replace(/^\/admin/, '')
  const destino = resto === '/entrar' ? '/entrar' : `/painel${resto}`
  return <Navigate to={destino + search} replace />
}
