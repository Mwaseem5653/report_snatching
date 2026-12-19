"use client";

import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Footer from "@/components/Footer";
import Image from "next/image";
import { 
  ShieldCheck, 
  Search, 
  FileText,
  PhoneCall,
  Info,
  ExternalLink,
  ArrowRight,
  Clock,
  CheckCircle2,
  Siren,
  Database,
  Target,
  Eye,
  AlertTriangle,
  Smartphone,
  Lock,
  Camera,
  Maximize2,
  X
} from "lucide-react";

// Capacitor Imports
import { Capacitor } from "@capacitor/core";
import { useRouter } from "next/navigation";

export default function LandingPage() {
  const router = useRouter();
  const [isNative, setIsNative] = useState(false);
  const [quickImei, setQuickImei] = useState("");
  const [selectedGalleryImg, setSelectedGalleryImg] = useState<{ src: string; title: string; tag: string } | null>(null);
  const adsInitialized = useRef(false);

  const handleQuickImeiCheck = (e: React.FormEvent) => {
    e.preventDefault();
    router.push("/authentication/login");
  };
  
  // 🔹 Modern Routing: Redirect Native users immediately
  useEffect(() => {
    const isApp = Capacitor.getPlatform() !== 'web';
    setIsNative(isApp);
    
    if (isApp) {
        router.push("/authentication/login");
    }
  }, [router]);

  useEffect(() => {
    // 🚀 Initialize Google AdSense safely
    if (!adsInitialized.current) {
        try {
            const adsbygoogle = (window as any).adsbygoogle;
            if (adsbygoogle && document.querySelectorAll('.adsbygoogle:not([data-adsbygoogle-status])').length > 0) {
                adsbygoogle.push({});
                adsInitialized.current = true;
            }
        } catch (err) {
            console.error("AdSense push error:", err);
        }
    }
  }, []);

  const publicServices = [
    { 
      icon: <FileText className="h-7 w-7 text-indigo-600" />,
      title: "Online Complaint", 
      titleUr: "آن لائن شکایت",
      desc: "Lodge reports for mobile snatching, theft, or loss securely from anywhere with instant tracking.",
      link: "/dashboard/normal-user",
      badge: "Citizen Portal"
    },
    { 
      icon: <Search className="h-7 w-7 text-blue-600" />,
      title: "Verify IMEI", 
      titleUr: "آئی ایم ای آئی تصدیق",
      desc: "Check if a mobile device is reported stolen or blacklisted in the Sindh Police verified database.",
      link: "/authentication/login",
      badge: "Quick Check"
    },
    { 
      icon: <ShieldCheck className="h-7 w-7 text-emerald-600" />,
      title: "Character Certificate", 
      titleUr: "کیریکٹر سرٹیفکیٹ",
      desc: "Apply for official police character verification certificates online with streamlined approval.",
      link: "#",
      badge: "Verification"
    },
  ];

  const caseStats = [
    { label: "Cases Resolved", labelUr: "حل شدہ کیسز", percent: 82, count: "14,820+", color: "#10b981", track: "rgba(16,185,129,0.15)", badge: "Overall" },
    { label: "Completed", labelUr: "مکمل", percent: 76, count: "11,260", color: "#38bdf8", track: "rgba(56,189,248,0.15)", badge: "Verified" },
    { label: "In Process", labelUr: "جاری", percent: 18, count: "2,670", color: "#fbbf24", track: "rgba(251,191,36,0.15)", badge: "Active" },
    { label: "Pending", labelUr: "زیر التوا", percent: 6, count: "890", color: "#f43f5e", track: "rgba(244,63,94,0.15)", badge: "Queue" },
  ];

  const safetyTips = [
    {
      icon: <Smartphone className="h-6 w-6 text-amber-400" />,
      title: "Save Your IMEI Number",
      titleUr: "اپنا IMEI نمبر محفوظ رکھیں",
      desc: "Dial *#06# and save your 15-digit IMEI number & box receipt safely. It is essential for tracking stolen devices."
    },
    {
      icon: <Search className="h-6 w-6 text-sky-400" />,
      title: "Verify Before Buying Used Phones",
      titleUr: "پرانا موبائل خریدنے سے پہلے تصدیق کریں",
      desc: "Always check the IMEI status on the portal and demand original box plus seller CNIC copy before purchase."
    },
    {
      icon: <Siren className="h-6 w-6 text-red-400" />,
      title: "Report Immediately on 15 & Portal",
      titleUr: "فوری طور پر 15 اور پورٹل پر رپورٹ کریں",
      desc: "In case of snatching or theft, call 15 right away and submit an online complaint so IMEI blocking starts fast."
    },
    {
      icon: <Lock className="h-6 w-6 text-emerald-400" />,
      title: "Enable Find My Device & Lock",
      titleUr: "اسکرین لاک اور ٹریکنگ آن رکھیں",
      desc: "Keep strong biometric/PIN lock, Find My Device / iCloud active, and avoid using phones openly at traffic signals."
    },
  ];

  const galleryImages = [
    { src: "/disimage1.jpg", title: "Field Operations & Patrolling", tag: "Rapid Response" },
    { src: "/disimage2.jpg", title: "Community Safety Drive", tag: "Public Trust" },
    { src: "/disimage3.jpg", title: "Digital Command & Monitoring", tag: "Smart Policing" },
  ];

  if (isNative) {
      return (
          <div className="min-h-screen bg-gradient-to-br from-[#071d33] via-[#0a2c4e] to-[#041324] flex items-center justify-center">
              <div className="relative w-24 h-24 animate-pulse">
                  <Image src="/logo.png" alt="Loading..." fill className="object-contain drop-shadow-2xl" />
              </div>
          </div>
      );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      
      {/* 🔹 Top Emergency Bar */}
      <div className="bg-[#071d33] text-white py-2.5 px-6 border-b border-white/10 hidden md:block">
        <div className="container mx-auto flex justify-between items-center text-[11px] font-semibold tracking-wider uppercase">
          <div className="flex gap-6 items-center">
            <span className="flex items-center gap-2 bg-red-600/20 text-red-400 px-3 py-1 rounded-full border border-red-500/30">
              <PhoneCall size={13} className="text-red-500 animate-bounce" /> Emergency Response: <strong className="text-white">15</strong>
            </span>
            <span className="flex items-center gap-2 bg-blue-600/20 text-blue-300 px-3 py-1 rounded-full border border-blue-500/30">
              <Info size={13} className="text-blue-400" /> IGP Complaint Cell: <strong className="text-white">9110</strong>
            </span>
          </div>
          <div className="flex gap-4 items-center text-slate-300">
            <button className="hover:text-white transition-colors">English</button>
            <span className="text-white/20">|</span>
            <button className="hover:text-white transition-colors font-urdu font-bold">اردو</button>
          </div>
        </div>
      </div>

      {/* 🔹 Main Institutional Header (Restored Clean Institutional Style) */}
      <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm transition-all">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-12 w-12 drop-shadow-md">
               <Image src="/logo.png" alt="Sindh Police Logo" fill className="object-contain" priority />
            </div>
            <div className="leading-tight border-l-2 border-slate-200 pl-4">
              <h1 className="text-xl font-black text-[#0a2c4e] tracking-tight">SINDH POLICE</h1>
              <p className="text-[10px] font-bold text-red-600 tracking-[0.25em] uppercase">Proud to Serve</p>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-7 text-xs font-bold text-slate-700 uppercase tracking-widest">
             <Link href="#about" className="hover:text-[#0a2c4e] transition-colors py-1 relative group">
               About Us
               <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#0a2c4e] transition-all duration-300 group-hover:w-full"></span>
             </Link>
             <Link href="#services" className="hover:text-[#0a2c4e] transition-colors py-1 relative group">
               Public Services
               <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#0a2c4e] transition-all duration-300 group-hover:w-full"></span>
             </Link>
             <Link href="#gallery" className="hover:text-[#0a2c4e] transition-colors py-1 relative group">
               Gallery
               <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#0a2c4e] transition-all duration-300 group-hover:w-full"></span>
             </Link>
             <Link href="#contact" className="hover:text-[#0a2c4e] transition-colors py-1 relative group">
               Contact
               <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#0a2c4e] transition-all duration-300 group-hover:w-full"></span>
             </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/dashboard/normal-user">
              <Button className="font-bold bg-red-600 hover:bg-red-700 text-white h-10 px-4 sm:px-5 rounded-xl uppercase text-xs tracking-wider shadow-md hover:shadow-lg transition-all">
                Lodge Complaint
              </Button>
            </Link>
            <Link href="/authentication/login">
              <Button className="font-bold bg-[#0a2c4e] hover:bg-[#071d33] text-white h-10 px-5 sm:px-6 rounded-xl uppercase text-xs tracking-wider shadow-md hover:shadow-lg transition-all">
                Login
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* 🔹 Hero Section - Full Screen Crisp Background */}
      <section className="relative overflow-hidden border-b border-slate-200 min-h-[calc(100vh-5rem)] w-full">
        
        {/* Background Image Container (Full Screen, No Blur, No White Shade) */}
        <div className="absolute inset-0 z-0 pointer-events-none">
           <Image 
             src="/police1.png" 
             alt="Police Operations Background" 
             fill 
             className="object-cover object-center" 
             sizes="100vw"
             quality={100} 
             priority 
           />
        </div>
      </section>

      {/* 🔹 Command & Quick Action Bar (Task-Oriented Civic UX) */}
      <section className="bg-[#030d22] text-white border-b border-blue-400/20 relative z-20">
        <div className="container mx-auto px-6 py-6">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5">
            
            {/* Quick IMEI Search / Verification Bar */}
            <form onSubmit={handleQuickImeiCheck} className="flex-1 max-w-2xl">
              <div className="flex items-center bg-white/5 border border-white/15 focus-within:border-sky-400/60 rounded-2xl p-1.5 backdrop-blur-md transition-all">
                <div className="pl-3.5 pr-2 text-sky-400">
                  <Search className="h-5 w-5" />
                </div>
                <input
                  type="text"
                  value={quickImei}
                  onChange={(e) => setQuickImei(e.target.value)}
                  placeholder="Enter 15-digit IMEI to verify device status..."
                  aria-label="Verify IMEI Number"
                  className="w-full bg-transparent text-sm text-white placeholder:text-blue-200/60 focus:outline-none py-2.5 px-2 font-mono"
                />
                <Button
                  type="submit"
                  className="h-11 px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#030d22] font-extrabold text-xs uppercase tracking-wider shrink-0 transition-all"
                >
                  Verify IMEI
                </Button>
              </div>
            </form>

            {/* Quick Emergency & Trust Pills */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-red-600/15 border border-red-500/30">
                <Siren className="h-4 w-4 text-red-400 animate-pulse" />
                <div className="leading-tight">
                  <span className="text-[10px] uppercase tracking-wider text-red-300 block font-bold">Emergency</span>
                  <span className="text-sm font-black font-mono text-white">Dial 15</span>
                </div>
              </div>
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25">
                <Clock className="h-4 w-4 text-amber-400" />
                <div className="leading-tight">
                  <span className="text-[10px] uppercase tracking-wider text-amber-300 block font-bold">Availability</span>
                  <span className="text-sm font-black text-white">24/7 Portal</span>
                </div>
              </div>
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <div className="leading-tight">
                  <span className="text-[10px] uppercase tracking-wider text-emerald-300 block font-bold">Registry</span>
                  <span className="text-sm font-black text-white">Verified</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 🔹 Citizen Services Bento Grid */}
      <section id="services" className="py-20 lg:py-24 bg-slate-50 relative overflow-hidden">
        <div className="container mx-auto px-6 relative z-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="space-y-2.5 max-w-xl">
              <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.25em] text-[#072459] bg-blue-100/90 px-3.5 py-1 rounded-full border border-blue-200">
                Top Citizen Tasks
              </span>
              <h2 className="text-3xl lg:text-4xl font-black text-[#041536] tracking-tight">
                Digital Policing Services
              </h2>
              <p className="text-slate-600 text-sm">
                Fast, accessible, and verified tools designed for immediate citizen action.
              </p>
            </div>
            <Link href="/dashboard/normal-user">
              <Button className="h-11 px-6 rounded-xl bg-[#041536] hover:bg-[#072459] text-white text-xs font-bold uppercase tracking-wider shadow-md">
                Open Citizen Portal <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>

          {/* Bento Grid: Featured Online Complaint (2 cols) + 2 Secondary Cards */}
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Featured Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="lg:col-span-6 p-8 rounded-3xl bg-gradient-to-br from-[#041536] via-[#072459] to-[#030d22] text-white shadow-xl shadow-blue-950/15 border border-blue-400/20 flex flex-col justify-between relative overflow-hidden"
            >
              <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sky-500/10 blur-2xl pointer-events-none" />
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15">
                    <FileText className="h-7 w-7 text-amber-400" />
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-red-600 text-white">
                    Primary Service
                  </span>
                </div>
                <h3 className="text-2xl font-black mb-1">{publicServices[0].title}</h3>
                <p className="text-amber-400 font-urdu font-bold text-sm mb-3">{publicServices[0].titleUr}</p>
                <p className="text-blue-100/85 text-sm leading-relaxed mb-8">{publicServices[0].desc}</p>

                {/* Embedded 3-Step Mini Flow */}
                <div className="grid grid-cols-3 gap-3 mb-8">
                  {[
                    { step: "01", label: "Submit Report" },
                    { step: "02", label: "IMEI Sync" },
                    { step: "03", label: "Live Tracking" },
                  ].map((s, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white/5 border border-white/10">
                      <span className="text-xs font-mono font-black text-amber-400 block">{s.step}</span>
                      <span className="text-xs font-bold text-white">{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Link href={publicServices[0].link} className="inline-flex items-center justify-between px-5 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold uppercase tracking-wider transition-all group">
                <span>Lodge Online Complaint</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </motion.div>

            {/* Secondary Cards */}
            <div className="lg:col-span-6 grid sm:grid-cols-2 gap-6">
              {publicServices.slice(1).map((service, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="group p-7 bg-white border border-slate-200 hover:border-blue-500/40 rounded-3xl shadow-sm hover:shadow-xl transition-all flex flex-col justify-between relative overflow-hidden"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#041536] to-blue-600 opacity-80" />
                  <div>
                    <div className="flex justify-between items-start mb-6">
                      <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 group-hover:scale-105 transition-transform">
                        {service.icon}
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 bg-slate-100 text-slate-700 rounded-full">
                        {service.badge}
                      </span>
                    </div>
                    <h3 className="text-xl font-black text-[#041536] mb-1">{service.title}</h3>
                    <p className="text-red-600 font-urdu font-bold text-sm mb-3">{service.titleUr}</p>
                    <p className="text-slate-600 text-sm leading-relaxed mb-6">{service.desc}</p>
                  </div>
                  <Link href={service.link} className="inline-flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#041536] group-hover:text-red-600 pt-4 border-t border-slate-100 transition-colors">
                    <span>Access Service</span>
                    <ExternalLink size={14} className="group-hover:translate-x-1 group-hover:-translate-y-0.5 transition-transform" />
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 🔹 Command Center Case Telemetry (Animated Circular Gauges) */}
      <section className="py-20 bg-[#030b1c] text-white border-y border-blue-400/20 relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(56,189,248,0.14),transparent_60%)] pointer-events-none" />
        <div className="container mx-auto px-6 relative z-10">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.25em] text-sky-300 bg-sky-500/10 px-4 py-1.5 rounded-full border border-sky-400/25">
              <Database size={13} /> Case Telemetry
            </span>
            <h2 className="text-3xl lg:text-4xl font-black tracking-tight uppercase">
              Cases Resolution & Status
            </h2>
            <p className="text-blue-200/75 text-sm">
              Transparent overview of resolved, completed, in-process, and pending complaints across Sindh.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {caseStats.map((stat, i) => {
              const radius = 48;
              const circumference = 2 * Math.PI * radius;
              const strokeDashoffset = circumference - (stat.percent / 100) * circumference;

              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.1 }}
                  className="bg-white/[0.04] backdrop-blur-md border border-white/10 hover:border-sky-400/40 rounded-3xl p-6 flex flex-col items-center text-center transition-all hover:bg-white/[0.07]"
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-white/10 text-blue-100 mb-5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: stat.color }} />
                    {stat.badge}
                  </div>

                  <div className="relative w-32 h-32 flex items-center justify-center mb-5">
                    <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke={stat.track}
                        strokeWidth="10"
                      />
                      <motion.circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke={stat.color}
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        initial={{ strokeDashoffset: circumference }}
                        whileInView={{ strokeDashoffset }}
                        viewport={{ once: true }}
                        transition={{ duration: 1.1, delay: i * 0.12, ease: "easeOut" }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-black font-mono tabular-nums text-white">{stat.percent}%</span>
                      <span className="text-[11px] font-mono font-bold text-blue-200/80">{stat.count}</span>
                    </div>
                  </div>

                  <h3 className="text-base font-extrabold text-white">{stat.label}</h3>
                  <p className="text-xs font-urdu font-bold text-amber-300 mt-1">{stat.labelUr}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 🔹 Mission & Vision Section */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.25em] text-red-600 bg-red-50 px-4 py-1.5 rounded-full border border-red-100">
              Our Purpose
            </span>
            <h2 className="text-3xl lg:text-4xl font-black text-[#041536] tracking-tight uppercase">
              Mission & Vision
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="p-8 md:p-10 rounded-3xl bg-gradient-to-br from-[#041536] to-[#072459] text-white shadow-xl shadow-blue-950/15 border border-blue-400/20 relative overflow-hidden"
            >
              <div className="absolute -right-8 -bottom-8 w-40 h-40 opacity-10 pointer-events-none">
                <Image src="/logo.png" alt="" fill className="object-contain" />
              </div>
              <div className="p-3.5 bg-white/10 rounded-2xl w-fit mb-6 border border-white/15">
                <Target className="h-7 w-7 text-amber-400" />
              </div>
              <h3 className="text-2xl font-black tracking-tight mb-1">Our Mission</h3>
              <p className="text-amber-400 font-urdu font-bold text-sm mb-4">ہمارا مشن</p>
              <p className="text-blue-100/90 text-sm md:text-base leading-relaxed">
                To deliver transparent, rapid, and technology-driven policing across Sindh — empowering citizens to report mobile snatching and theft digitally, track IMEI recovery in real time, and experience accountable law enforcement.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="p-8 md:p-10 rounded-3xl bg-slate-50 border border-slate-200 hover:border-[#0a2c4e]/30 shadow-sm hover:shadow-xl transition-all relative overflow-hidden"
            >
              <div className="p-3.5 bg-red-600/10 rounded-2xl w-fit mb-6 border border-red-500/20">
                <Eye className="h-7 w-7 text-red-600" />
              </div>
              <h3 className="text-2xl font-black text-[#041536] tracking-tight mb-1">Our Vision</h3>
              <p className="text-red-600 font-urdu font-bold text-sm mb-4">ہمارا وژن</p>
              <p className="text-slate-600 text-sm md:text-base leading-relaxed">
                A safer Sindh and a stronger Pakistan where smart digital policing bridges the gap between citizens and police, deters street crime through verified IMEI intelligence, and upholds dignity, safety, and protection for all.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 🔹 Ahtyati Tadabeer (Safety Precautions) */}
      <section className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-800 bg-amber-100 px-4 py-1.5 rounded-full border border-amber-200">
              <AlertTriangle size={14} /> Public Awareness
            </span>
            <h2 className="text-3xl lg:text-4xl font-black text-[#041536] tracking-tight">
              Ahtyati Tadabeer <span className="text-red-600 font-urdu text-2xl lg:text-3xl ml-2">احتیاطی تدابیر</span>
            </h2>
            <p className="text-slate-600 text-sm">
              Essential safety precautions every citizen should follow to protect their mobile devices and stay safe.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {safetyTips.map((tip, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-sm hover:shadow-xl hover:border-[#0a2c4e]/30 transition-all flex gap-5 items-start"
              >
                <div className="p-3.5 rounded-2xl bg-[#041536] shadow-md shrink-0">
                  {tip.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-lg font-extrabold text-[#041536]">{tip.title}</h3>
                    <span className="text-xs font-mono font-black text-slate-300">0{i + 1}</span>
                  </div>
                  <p className="text-xs font-urdu font-bold text-red-600 mb-2.5">{tip.titleUr}</p>
                  <p className="text-slate-600 text-sm leading-relaxed">{tip.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 🔹 Operations Gallery Bento Section with Lightbox */}
      <section id="gallery" className="py-20 bg-white border-b border-slate-200">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.25em] text-[#072459] bg-blue-100/80 px-4 py-1.5 rounded-full border border-blue-200">
              <Camera size={14} /> Media & Operations
            </span>
            <h2 className="text-3xl lg:text-4xl font-black text-[#041536] tracking-tight uppercase">
              Sindh Police Gallery
            </h2>
            <p className="text-slate-600 text-sm">
              Click any photo to view highlights from our field operations and citizen safety initiatives.
            </p>
          </div>

          <div className="grid md:grid-cols-12 gap-6">
            {galleryImages.map((img, i) => (
              <motion.button
                key={i}
                type="button"
                onClick={() => setSelectedGalleryImg(img)}
                initial={{ opacity: 0, scale: 0.97 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className={`group relative rounded-3xl overflow-hidden border border-slate-200 shadow-md hover:shadow-2xl transition-all bg-[#041536] text-left focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  i === 0 ? "md:col-span-6 md:row-span-2 min-h-[320px]" : "md:col-span-3 min-h-[220px]"
                }`}
              >
                <Image
                  src={img.src}
                  alt={img.title}
                  fill
                  className="object-cover object-top group-hover:scale-105 transition-transform duration-500"
                  sizes={i === 0 ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, 25vw"}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#030d22] via-[#030d22]/25 to-transparent opacity-90" />
                <div className="absolute top-4 right-4 p-2 rounded-full bg-white/15 backdrop-blur-md text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 size={15} />
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-5 z-10">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-600 text-white mb-2">
                    {img.tag}
                  </span>
                  <h3 className={`font-bold text-white leading-snug ${i === 0 ? "text-xl" : "text-sm"}`}>
                    {img.title}
                  </h3>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* 🔹 Gallery Lightbox Modal */}
      <AnimatePresence>
        {selectedGalleryImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedGalleryImg(null)}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full bg-[#041536] rounded-3xl overflow-hidden border border-white/15 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setSelectedGalleryImg(null)}
                aria-label="Close image preview"
                className="absolute top-4 right-4 z-20 p-2.5 rounded-full bg-black/60 hover:bg-red-600 text-white transition-colors"
              >
                <X size={20} />
              </button>
              <div className="relative w-full aspect-[16/10] bg-black">
                <Image
                  src={selectedGalleryImg.src}
                  alt={selectedGalleryImg.title}
                  fill
                  className="object-contain"
                />
              </div>
              <div className="p-5 flex items-center justify-between gap-4 border-t border-white/10">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                    {selectedGalleryImg.tag}
                  </span>
                  <h4 className="text-lg font-bold text-white">{selectedGalleryImg.title}</h4>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 🔹 Official Message Bar */}
      <section id="about" className="bg-gradient-to-br from-[#031029] via-[#072459] to-[#041536] text-white py-20 overflow-hidden relative border-t border-blue-400/20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(56,189,248,0.12),transparent_55%)] pointer-events-none" />
        
        <div className="container mx-auto px-6 text-center max-w-4xl space-y-8 relative z-10">
           <motion.h2 
             initial={{ opacity: 0, scale: 0.95 }}
             whileInView={{ opacity: 1, scale: 1 }}
             viewport={{ once: true }}
             className="text-3xl md:text-4xl lg:text-5xl font-black tracking-tight uppercase leading-snug"
           >
             Empowering Citizens Through <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-yellow-400">Digital Justice</span>
           </motion.h2>
           <p className="text-blue-100/85 text-base md:text-lg leading-relaxed font-normal max-w-2xl mx-auto">
              The Sindh Police is dedicated to modernizing law enforcement, bridging the gap between police and public through technology, accountability, and swift action.
           </p>
           
           <div className="pt-4 grid grid-cols-3 gap-4 sm:gap-6 max-w-2xl mx-auto">
              <div className="p-5 bg-white/5 border border-blue-400/20 rounded-2xl backdrop-blur-sm group hover:bg-white/10 hover:border-red-400/50 transition-all">
                 <p className="text-3xl md:text-4xl font-black text-white group-hover:text-red-400 transition-colors">15</p>
                 <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200 mt-1">Police Helpline</p>
              </div>
              <div className="p-5 bg-white/5 border border-blue-400/20 rounded-2xl backdrop-blur-sm group hover:bg-white/10 hover:border-amber-400/50 transition-all">
                 <p className="text-3xl md:text-4xl font-black text-white group-hover:text-amber-400 transition-colors">9110</p>
                 <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200 mt-1">IGP Complaint</p>
              </div>
              <div className="p-5 bg-white/5 border border-blue-400/20 rounded-2xl backdrop-blur-sm group hover:bg-white/10 hover:border-sky-400/50 transition-all">
                 <p className="text-3xl md:text-4xl font-black text-white group-hover:text-sky-400 transition-colors">88.6</p>
                 <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200 mt-1">Police FM</p>
              </div>
           </div>

           <div className="pt-4">
             <Link href="/dashboard/normal-user">
               <Button className="h-12 px-8 rounded-xl text-xs font-bold uppercase tracking-wider bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-lg shadow-red-950/50 border border-red-400/30 transition-all group">
                 Lodge a Complaint Now <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
               </Button>
             </Link>
           </div>
        </div>
      </section>

      {/* 🔹 Advertisement / Partners Section */}
      <section className="py-10 bg-white border-t border-slate-100">
        <div className="container mx-auto px-6">
          <div className="flex flex-wrap justify-center gap-6">
            <div className="w-full max-w-4xl min-h-[90px] flex items-center justify-center overflow-hidden">
                <ins className="adsbygoogle"
                    style={{ display: 'block' }}
                    data-ad-client="ca-pub-5961112055480826"
                    data-ad-slot="auto"
                    data-ad-format="auto"
                    data-full-width-responsive="true"></ins>
            </div>
          </div>
        </div>
      </section>

      <div id="contact">
        <Footer />
      </div>
    </div>
  );
}
