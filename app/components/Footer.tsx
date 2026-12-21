
import Link from "next/link";
import { Sprout, Mail, Phone, MapPin } from "lucide-react";

export default function Footer() {
  return (
    <footer id="footer" className="bg-[#25324A] text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">

        {/* Brand */}
        <div>
          <Link href="/" className="mb-5 flex items-center gap-2">
            <Sprout size={30} className="text-[#E7A75B]" />
            <span className="text-2xl font-bold">
              Krishi<span className="text-[#E7A75B]">Haat</span>
            </span>
          </Link>

          <p className="max-w-xs text-sm leading-7 text-gray-300">
            Connecting farmers directly with families. Pre-order fresh
            harvests and support local farmers across Bangladesh.
          </p>

          
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="mb-5 text-lg font-bold text-[#E7A75B]">
            Quick Links
          </h3>
          <div className="flex flex-col gap-3 text-sm text-gray-300">
            <Link href="/" className="hover:text-[#E7A75B]">Home</Link>
            <Link href="/harvests" className="hover:text-[#E7A75B]">Explore Harvests</Link>
            <Link href="/#how-it-works" className="hover:text-[#E7A75B]">How It Works</Link>
            <Link href="/about" className="hover:text-[#E7A75B]">About Us</Link>
          </div>
        </div>

        {/* For Users */}
        <div>
          <h3 className="mb-5 text-lg font-bold text-[#E7A75B]">
            Join KrishiHaat
          </h3>
          <div className="flex flex-col gap-3 text-sm text-gray-300">
            <Link href="/register" className="hover:text-[#E7A75B]">Become a Buyer</Link>
            <Link href="/operator/register" className="hover:text-[#E7A75B]">Become an Operator</Link>
            <Link href="/login" className="hover:text-[#E7A75B]">Login</Link>
            <Link href="/ai-assistant" className="hover:text-[#E7A75B]">AI Assistant</Link>
          </div>
        </div>

        {/* Contact */}
        <div>
          <h3 className="mb-5 text-lg font-bold text-[#E7A75B]">
            Contact Us
          </h3>

          <div className="flex flex-col gap-4 text-sm text-gray-300">
            <p className="flex items-center gap-3">
              <Mail size={18} className="text-[#E7A75B]" />
              support@krishihaat.com
            </p>
            <p className="flex items-center gap-3">
              <Phone size={18} className="text-[#E7A75B]" />
              +880 1XXXXXXXXX
            </p>
            <p className="flex items-center gap-3">
              <MapPin size={18} className="text-[#E7A75B]" />
              Bangladesh
            </p>
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="border-t border-white/10 px-6 py-5">
        <p className="text-center text-sm text-gray-400">
          © {new Date().getFullYear()} KrishiHaat. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
