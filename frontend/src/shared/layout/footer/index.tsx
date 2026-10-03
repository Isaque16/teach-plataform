import FooterNav from './FooterNav.tsx'
import FooterLogo from './FooterLogo.tsx'
import FooterNavItem from './FooterNavItem.tsx'
import FooterBottom from './FooterBottom.tsx'

export default function Footer() {
  return (
    <footer className="bg-dark-blue text-white p-10">
      <div className="footer sm:footer-horizontal">
        <FooterLogo />

        <FooterNav title="Platform">
          <FooterNavItem href="/plans">Plans</FooterNavItem>
          <FooterNavItem href="/teachers">Find Teachers</FooterNavItem>
          <FooterNavItem href="/">Home</FooterNavItem>
        </FooterNav>

        <FooterNav title="For Students">
          <FooterNavItem href="/signup">Create Account</FooterNavItem>
          <FooterNavItem href="/login">Sign In</FooterNavItem>
          <FooterNavItem href="/teachers">Explore Teachers</FooterNavItem>
        </FooterNav>

        <FooterNav title="For Teachers">
          <FooterNavItem href="/signup">Register as Teacher</FooterNavItem>
          <FooterNavItem href="#">How It Works</FooterNavItem>
          <FooterNavItem href="#">Resources</FooterNavItem>
        </FooterNav>

        <FooterNav title="Company">
          <FooterNavItem href="#">About Us</FooterNavItem>
          <FooterNavItem href="#">Contact</FooterNavItem>
          <FooterNavItem href="#">Privacy Policy</FooterNavItem>
          <FooterNavItem href="#">Terms of Service</FooterNavItem>
        </FooterNav>
      </div>

      <FooterBottom />
    </footer>
  )
}
