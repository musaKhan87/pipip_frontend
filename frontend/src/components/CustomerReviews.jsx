import React, { memo, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { Star, ExternalLink, MapPin } from "lucide-react";

const emptySubscribe = () => () => {};
const useIsClientMounted = () =>
  useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

const GOOGLE_REVIEWS_URL =
  "https://www.google.com/maps/place/Pipip+Rentals/@18.9605599,72.8363094,15.75z/data=!4m18!1m9!3m8!1s0x3be7cf0507c305ad:0x7db754dae7717c61!2sPipip+Rentals!8m2!3d18.9554204!4d72.8356721!9m1!1b1!16s%2Fg%2F11yv9vq894!3m7!1s0x3be7cf0507c305ad:0x7db754dae7717c61!8m2!3d18.9554204!4d72.8356721!9m1!1b1!16s%2Fg%2F11yv9vq894?authuser=0&hl=en&entry=ttu";

const avatarPalette = [
  "bg-blue-100 text-blue-900 border-blue-200",
  "bg-emerald-100 text-emerald-900 border-emerald-200",
  "bg-amber-100 text-amber-900 border-amber-200",
  "bg-purple-100 text-purple-900 border-purple-200",
  "bg-cyan-100 text-cyan-900 border-cyan-200",
  "bg-lime-100 text-lime-900 border-lime-200",
  "bg-pink-100 text-pink-900 border-pink-200",
  "bg-indigo-100 text-indigo-900 border-indigo-200",
];

const getInitials = (name) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
};

// All 40 genuine Google Maps customer reviews (Row 1: 20 reviews, Row 2: 20 reviews)
const googleReviews = [
  {
    id: "g-1",
    author: "Sohel Daudi",
    meta: "5 reviews",
    date: "2 weeks ago",
    rating: 5.0,
    quote:
      "Had a wonderful experience renting a bike in Mumbai! The bike was in excellent condition, well-maintained and very comfortable to ride. The service was smooth, the staff was friendly and supportive.",
  },
  {
    id: "g-2",
    author: "Mustan Sathalia",
    meta: "11 reviews · 7 photos",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Took a BMW 310 GS on rent for 5 days for a long ride with a pillion and I must say the booking process was very easy and seamless. The condition of the bike was also amazing, faced no issues at all during my entire ride. Highly recommend.",
  },
  {
    id: "g-3",
    author: "Cracky Is Crazy",
    meta: "1 review",
    date: "3 weeks ago",
    rating: 5.0,
    quote:
      "Had a wonderful experience with this bike rental service in Mumbai! The service was excellent, and the staff were extremely cooperative, friendly, and helpful throughout. The entire process was smooth and hassle-free.",
  },
  {
    id: "g-4",
    author: "Farid Solkar",
    meta: "5 reviews · 3 photos",
    date: "a week ago",
    rating: 5.0,
    quote:
      "Had a wonderful experience with Pipip Rental Bike! Rented a Suzuki Burgman for one day. The scooter was in excellent condition, clean and comfortable.",
  },
  {
    id: "g-5",
    author: "Akilesh Kumar",
    meta: "Local Guide · 71 reviews",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Nice people, polite and professional behaviour. Vehicles are also maintained well.",
  },
  {
    id: "g-6",
    author: "Vudukula Udaysai",
    meta: "5 reviews · 1 photo",
    date: "4 months ago",
    rating: 5.0,
    quote:
      "Great service and well maintained bikes. People are also very co operative.",
  },
  {
    id: "g-7",
    author: "ROHAN BANSAL",
    meta: "5 reviews · 2 photos",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Rented out BMW 310 for a week and it was a very nice experience. The bike was very clean and everything was very proper. No damage no problems in the bike and for one week it runs smoothly and helped me a lot.",
  },
  {
    id: "g-8",
    author: "Joysmit",
    meta: "1 review",
    date: "a week ago",
    rating: 5.0,
    quote:
      "Had a great experience renting the scooty! The vehicle was in good condition, well-maintained, and comfortable to ride. The rental process was smooth, and the owner was cooperative and helpful. Overall, a hassle-free experience. Highly recommended!",
  },
  {
    id: "g-9",
    author: "Govardhan Chebrolu",
    meta: "2 reviews · 1 photo",
    date: "a month ago",
    rating: 5.0,
    quote:
      "It was our first-ever trip to Mumbai, and I visited the city with my wife for a 3-day getaway. Honestly, Pipip Rentals is the best bike rental service in Mumbai!",
  },
  {
    id: "g-10",
    author: "Atom Shinde",
    meta: "2 reviews · 1 photo",
    date: "2 months ago",
    rating: 5.0,
    quote:
      "Took BMW Speed 310 from them. Went Lonavala and bike was in best condition. Superb service.",
  },
  {
    id: "g-11",
    author: "Zaid Hashmi",
    meta: "5 reviews · 2 photos",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Great service and bikes… seamless process of taking and dropping the bike… staff is also very co operative. They are doing an excellent work…!",
  },
  {
    id: "g-12",
    author: "Owais Raza",
    meta: "1 review",
    date: "a month ago",
    rating: 5.0,
    quote: "Excellent service and a great bike rental experience!",
  },
  {
    id: "g-13",
    author: "ABDUL MUJEEB MUJEEB",
    meta: "Local Guide · 5 reviews",
    date: "a week ago",
    rating: 5.0,
    quote:
      "I took a Burgman from here, very excellent service hospitality and all. They gave very reasonable rates and the vehicle was also very good in condition. Manager Abdul Qadir was very polite, very much recommended.",
  },
  {
    id: "g-14",
    author: "S Shariq",
    meta: "3 reviews",
    date: "a week ago",
    rating: 5.0,
    quote:
      "Great staff, great management, great service. Thank you Mr Qadir, we will visit again in future.",
  },
  {
    id: "g-15",
    author: "Shoeb Khan",
    meta: "4 reviews · 1 photo",
    date: "3 months ago",
    rating: 5.0,
    quote:
      "Had a great experience, will must visit again and gonna make it my favourite one.",
  },
  {
    id: "g-16",
    author: "Armaan Khan",
    meta: "5 reviews · 1 photo",
    date: "5 months ago",
    rating: 5.0,
    quote:
      "One of the best bike rental and good service, very cooperative and they do pickup & drop service, I would recommend them.",
  },
  {
    id: "g-17",
    author: "shah abu",
    meta: "3 reviews · 1 photo",
    date: "5 months ago",
    rating: 5.0,
    quote:
      "One of the best bike rental service I've used — honest pricing, good condition bike and excellent customer support.",
  },
  {
    id: "g-18",
    author: "Nishant Ukey",
    meta: "2 reviews",
    date: "3 weeks ago",
    rating: 5.0,
    quote:
      "Took EV and Access from them for 2 days and came from Nagpur after reading their reviews. Well maintained scooters and full transparent they are. Genuine team, all the best.",
  },
  {
    id: "g-19",
    author: "Mohammad Said khan",
    meta: "3 reviews · 1 photo",
    date: "3 months ago",
    rating: 5.0,
    quote:
      "Came from Bhopal, took this beast in Mumbai. I will say if you want to rent a bike in Mumbai this is the place to rent a bike. Overall great experience with them.",
  },
  {
    id: "g-20",
    author: "Tosif Nagori",
    meta: "2 reviews",
    date: "2 months ago",
    rating: 5.0,
    quote:
      "Awesome experience with the rental service! Maine 4 din ke liye Burgman rent ki thi. Scooter ki condition ekdum top-notch thi aur ride bohot smooth rahi. Highly recommended!",
  },
  {
    id: "g-21",
    author: "thaim akbarraza",
    meta: "1 review",
    date: "a week ago",
    rating: 5.0,
    quote:
      "Came from Gujarat Jamnagar, taking bike on rent from past 3 months regularly whenever I come to Mumbai. Always got best bikes and moped, tried every bike from them. Best service and staff, must recommended.",
  },
  {
    id: "g-22",
    author: "Abid Ali",
    meta: "9 reviews · 14 photos",
    date: "2 weeks ago",
    rating: 5.0,
    quote:
      "Very good service, no issues at all, very reasonable price and all very cooperative people. I had no issues while riding the scooter and I would recommend to all people.",
  },
  {
    id: "g-23",
    author: "Sajid Khan",
    meta: "3 reviews",
    date: "2 months ago",
    rating: 5.0,
    quote:
      "Bike rental ka experience bahut achha raha. Bike clean aur proper condition mein thi, staff bhi helpful tha. Booking aur return ka process bilkul easy raha. Highly recommended!",
  },
  {
    id: "g-24",
    author: "Yash",
    meta: "Local Guide · 47 reviews",
    date: "8 months ago",
    rating: 5.0,
    quote:
      "Thank you for hassle free access to the rented bikes with minimal paper work and formalities. The way to their office is through a crowded market but you may contact Mr. Osama upon reaching and he will guide you through.",
  },
  {
    id: "g-25",
    author: "karthikeya likku",
    meta: "2 reviews · 1 photo",
    date: "2 months ago",
    rating: 5.0,
    quote:
      "Got Burgman from them and it was in great condition. They have got at least 10-12 Burgman, which is great. Do visit them. Came from Hyderabad.",
  },
  {
    id: "g-26",
    author: "Ram Kumar",
    meta: "9 reviews · 2 photos",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Pros: 1. They speak English, friendly and responsive. 2. They are ready to refund in case of issues with the two wheeler.",
  },
  {
    id: "g-27",
    author: "Zubair Ali",
    meta: "2 reviews",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Got Access 125 from them. Came from Moradabad. Superb bike condition. Took this scooter for 1 week and it didn't disappoint even for once. Must try.",
  },
  {
    id: "g-28",
    author: "Shakbabuchuriwala1997",
    meta: "Local Guide · 10 reviews",
    date: "a month ago",
    rating: 4.0,
    quote:
      "Service slow hai inki lekin ladke ache hai mehnaat krte hai apne kaam mei mehnaat krege to aage nikal jaege.",
  },
  {
    id: "g-29",
    author: "Shahid",
    meta: "1 review",
    date: "3 weeks ago",
    rating: 5.0,
    quote:
      "We have taken electric Ather which is good in condition and they are so responsible they also helped us to find the charging station. Thank you Rehan bhai and Aaqib bhai.",
  },
  {
    id: "g-30",
    author: "Majeed_ photography #MH26",
    meta: "5 reviews · 15 photos",
    date: "2 months ago",
    rating: 5.0,
    quote:
      "Best service... seamless process in taking the bike... bikes are also well maintained and has no issues in riding... must try when in Mumbai.",
  },
  {
    id: "g-31",
    author: "Mansur Shaikh",
    meta: "3 reviews",
    date: "2 weeks ago",
    rating: 5.0,
    quote:
      "I came Mumbai to enjoy my vacation. I have taken Activa for 1 day, good service received by Pipip team.",
  },
  {
    id: "g-32",
    author: "Asish Ghosh",
    meta: "2 reviews",
    date: "4 weeks ago",
    rating: 5.0,
    quote:
      "We were afraid before taking the bike for hidden charges. Now all our fear has ended. Genuine team and process. Good work Rehan bhai and team.",
  },
  {
    id: "g-33",
    author: "Yasir Khira",
    meta: "3 reviews",
    date: "2 months ago",
    rating: 5.0,
    quote:
      "Had a really good experience with Pipip Two Wheel Rental. The bike was in good condition and the whole rental process was simple and quick. The staff was helpful and everything went smoothly. Would definitely recommend them.",
  },
  {
    id: "g-34",
    author: "Azaan Batliwala",
    meta: "2 reviews",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Exceptional service, loved it, did not call to disturb once even though I was late and they have a very good collection of bikes.",
  },
  {
    id: "g-35",
    author: "Sahanamaj Quadri",
    meta: "3 reviews",
    date: "3 weeks ago",
    rating: 5.0,
    quote:
      "Taken Access on rent, very excellent service given by Abdul Qadir and the scooty was well maintained.. good luck Pipip.",
  },
  {
    id: "g-36",
    author: "Nishant Mathur",
    meta: "1 review",
    date: "3 weeks ago",
    rating: 5.0,
    quote:
      "Awesome and smooth rental process. The owner is very helpful and friendly. Must recommend!",
  },
  {
    id: "g-37",
    author: "Haider Ahmed",
    meta: "2 reviews",
    date: "a month ago",
    rating: 5.0,
    quote:
      "Had a really good experience with Pipip Bike Rental Mumbai. The bike was in excellent condition, clean, and well-maintained. The rental process was smooth and hassle-free, and the staff was friendly and cooperative.",
  },
  {
    id: "g-38",
    author: "Prashanth Reddy",
    meta: "Local Guide · 18 reviews",
    date: "3 months ago",
    rating: 5.0,
    quote: "Good Service and Quality of bike.",
  },
  {
    id: "g-39",
    author: "Ruhan Syed",
    meta: "2 reviews",
    date: "2 weeks ago",
    rating: 5.0,
    quote: "Really good service. Try karna kabhi Mumbai aao to.",
  },
  {
    id: "g-40",
    author: "Amal Muhammed",
    meta: "5 reviews",
    date: "a month ago",
    rating: 5.0,
    quote:
      "They got amazing collection of bike on an affordable price. Also the daily limit is high per day so that you won't be trouble of exceeding the limit atleast for a day. 100% recommended.",
  },
].map((item, idx) => ({
  ...item,
  initials: getInitials(item.author),
  avatarBg: avatarPalette[idx % avatarPalette.length],
}));

const textReviewsRow1 = googleReviews.slice(0, 20);
const textReviewsRow2 = googleReviews.slice(20, 40);

export default function CustomerReviews() {
  const sectionRef = useRef(null);
  const [isInView, setIsInView] = useState(true);
  const mounted = useIsClientMounted();

  const track1Items = mounted
    ? [...textReviewsRow1, ...textReviewsRow1]
    : textReviewsRow1.slice(0, 8);
  const track2Items = mounted
    ? [...textReviewsRow2, ...textReviewsRow2]
    : textReviewsRow2.slice(0, 8);

  // Pause off-screen marquee animations so zero GPU/CPU work runs while scrolled away
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { rootMargin: "150px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const marqueeStyle = {
    animationDuration: "110s",
    animationPlayState: isInView ? "running" : "paused",
  };

  return (
    <section
      ref={sectionRef}
      id="reviews"
      className="py-16 md:py-24 relative overflow-hidden bg-white border-t border-slate-200/80"
    >
      {/* Shared SVG sprite symbols to avoid duplicating paths across 80 review cards */}
      <svg aria-hidden="true" className="hidden">
        <defs>
          <symbol id="pipip-star" viewBox="0 0 24 24">
            <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
          </symbol>
          <symbol id="pipip-quote" viewBox="0 0 24 24">
            <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
          </symbol>
        </defs>
      </svg>
      {/* Lightweight Ambient Lighting (GPU Composited) */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[350px] bg-blue-500/5 rounded-full blur-3xl transform-gpu pointer-events-none" />

      {/* Grid Dot Overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(#0f172a0a_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none opacity-40" />

      <div className="container mx-auto px-4 relative z-10">
        {/* Genuine Google Reviews Horizontal Marquee */}
        <div className="space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, margin: "100px" }}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 text-amber-900 border border-amber-300/40 text-xs font-black shadow-2xs"
            >
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>VERIFIED GOOGLE REVIEWS • PIPIP RENTALS MUMBAI</span>
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "100px" }}
              className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight font-display leading-[1.15]"
            >
              Riders Love Pipip{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500">
                Across Mumbai
              </span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "100px" }}
              className="text-slate-600 text-xs sm:text-sm max-w-lg mx-auto"
            >
              Real, unedited Google reviews from travelers, daily commuters, and long-ride explorers.
            </motion.p>

            <div className="pt-1">
              <a
                href={GOOGLE_REVIEWS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Read all reviews on Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="relative overflow-hidden py-4 -mx-4 sm:-mx-8">
            <div className="absolute inset-y-0 left-0 w-12 sm:w-32 bg-gradient-to-r from-white to-transparent pointer-events-none z-10" />
            <div className="absolute inset-y-0 right-0 w-12 sm:w-32 bg-gradient-to-l from-white to-transparent pointer-events-none z-10" />

            {/* Track 1: Moving Right to Left (20 reviews) */}
            <div
              style={marqueeStyle}
              className="flex gap-4 sm:gap-6 animate-marquee-left pause-on-hover w-max mb-5 sm:mb-6 transform-gpu"
            >
              {track1Items.map((review, idx) => (
                <HorizontalReviewCard key={`track1-${review.id}-${idx}`} review={review} />
              ))}
            </div>

            {/* Track 2: Moving Left to Right (20 reviews) */}
            <div
              style={marqueeStyle}
              className="flex gap-4 sm:gap-6 animate-marquee-right pause-on-hover w-max transform-gpu"
            >
              {track2Items.map((review, idx) => (
                <HorizontalReviewCard key={`track2-${review.id}-${idx}`} review={review} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// GPU-Accelerated Review Card (Zero JS hover listeners, isolated paint containment)
const HorizontalReviewCard = memo(function HorizontalReviewCard({ review }) {
  const starCount = Math.round(review.rating);
  return (
    <div
      style={{ contain: "layout style paint" }}
      className="w-[310px] sm:w-[370px] bg-white border border-slate-200/90 hover:border-blue-300/90 rounded-2xl p-5 sm:p-6 transform-gpu transition-transform duration-300 ease-out hover:-translate-y-1.5 shadow-[0_2px_12px_-3px_rgba(15,23,42,0.06)] flex flex-col justify-between shrink-0 group select-none cursor-default"
    >
      <div>
        {/* Top Header: Quotation Icon & Google Relative Date */}
        <div className="flex items-start justify-between mb-3">
          <div className="text-slate-200 group-hover:text-blue-500/30 transition-colors">
            <svg className="w-7 h-7 fill-current" aria-hidden="true">
              <use href="#pipip-quote" />
            </svg>
          </div>

          <span className="text-xs text-slate-400 font-medium tracking-tight">
            {review.date}
          </span>
        </div>

        {/* Author Avatar, Name & Google Meta */}
        <div className="flex items-center gap-3 mb-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-xs sm:text-sm shrink-0 border ${review.avatarBg}`}
          >
            {review.initials}
          </div>

          <div className="min-w-0 flex-1">
            <p className="font-black text-xs sm:text-sm text-slate-900 tracking-tight truncate">
              {review.author}
            </p>
            <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
              {review.meta}
            </p>
          </div>
        </div>

        {/* Google Star Rating */}
        <div className="flex items-center gap-1.5 mb-2.5">
          <div className="flex text-amber-400 gap-0.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <svg
                key={i}
                aria-hidden="true"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`w-3.5 h-3.5 ${
                  i <= starCount
                    ? "fill-amber-400 text-amber-400"
                    : "fill-slate-200 text-slate-200"
                }`}
              >
                <use href="#pipip-star" />
              </svg>
            ))}
          </div>
          <span className="text-xs font-black text-slate-800 ml-1">
            {review.rating.toFixed(1)}
          </span>
        </div>

        {/* Genuine Review Quote Text */}
        <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed font-normal line-clamp-4">
          {review.quote}
        </p>
      </div>

      {/* Card Footer: Verified Google Review Badge */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
        <span className="font-semibold text-emerald-700">Verified Google Review</span>
        <span className="text-slate-400 font-medium">Google Maps</span>
      </div>
    </div>
  );
});
