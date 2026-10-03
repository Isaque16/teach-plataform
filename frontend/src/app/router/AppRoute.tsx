import { Route, Routes } from 'react-router-dom'
import { routes } from './routes'

const AppRouter = () => (
  <Routes>
    {routes.map((route, index) => (
      <Route element={route.element} key={index} path={route.path} />
    ))}
  </Routes>
)

export default AppRouter
