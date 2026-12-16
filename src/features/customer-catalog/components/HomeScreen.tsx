import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Star, AlertTriangle, ChevronRight, ChevronLeft } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useCustomerStore } from '../store/customer-store';
import { catalogService } from '../services/catalog-service';
import { queryKeys } from '../../../core/network/queryKeys';
import { CategoryCircleGrid } from './CategoryCircleGrid';
import { ProductCardGrid } from './ProductCardGrid';
import { StoreCardGrid } from './StoreCardGrid';
import { pageTransition } from '../../../core/theme/animations';
import { NotServiceableState } from '../../../components/ui/NotServiceableState';
import { DEFAULT_MAHASAMUND_ADDRESS, checkLocationServiceability } from '../../../core/config/serviceability';
import { SEOHead } from '../../../components/seo/SEOHead';

export const HomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { selectedAddress, setSelectedAddress } = useCustomerStore();
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);

  // Auto-resolve location on mount if not selected
  useEffect(() => {
    if (!selectedAddress) {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            const res = checkLocationServiceability({ latitude: lat, longitude: lng });
            if (res.isServiceable) {
              setSelectedAddress({
                ...DEFAULT_MAHASAMUND_ADDRESS,
                coordinates: { latitude: lat, longitude: lng },
                isServiceable: true,
              });
            } else {
              setSelectedAddress({
                ...DEFAULT_MAHASAMUND_ADDRESS,
                city: 'Outside Service Area',
                coordinates: { latitude: lat, longitude: lng },
                isServiceable: false,
              });
            }
          },
          () => {
            setSelectedAddress(DEFAULT_MAHASAMUND_ADDRESS);
          }
        );
      } else {
        setSelectedAddress(DEFAULT_MAHASAMUND_ADDRESS);
      }
    }
  }, [selectedAddress, setSelectedAddress]);

  const lat = selectedAddress?.coordinates?.latitude ?? 21.1085;
  const lng = selectedAddress?.coordinates?.longitude ?? 82.0965;
  const isServiceable = selectedAddress ? selectedAddress.isServiceable !== false : true;

  // Fetch Dynamic Home Feed
  const { data: homeFeed, isLoading: isFeedLoading, isError: isFeedError, refetch: refetchFeed } = useQuery({
    queryKey: queryKeys.homeFeed(lat, lng),
    queryFn: () => catalogService.getHomeFeed(lat, lng),
    enabled: isServiceable,
  });

  // Fetch categories so the "Shop by Category" header can surface a View All
  // link when more categories exist than the preview row shows. Shares the same
  // query key as CategoryCircleGrid, so this adds no extra network requests.
  const { data: categories } = useQuery({
    queryKey: queryKeys.categories(),
    queryFn: () => catalogService.getCategories(),
    enabled: isServiceable,
  });

  const dynamicBanners: any[] = Array.isArray((homeFeed as any)?.banners) ? (homeFeed as any).banners : [];
  const slidesCount = dynamicBanners.length > 0 ? dynamicBanners.length : 1;

  useEffect(() => {
    if (slidesCount <= 1) return;
    const timer = setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % slidesCount);
    }, 5000);
    return () => clearInterval(timer);
  }, [slidesCount]);

  // Parallel Category Shelf Queries — removed (sections 6–9 removed from home page)

  // Number of items shown per home section before a "View All" link appears.
  const CATEGORY_PREVIEW = 6;
  const STORE_PREVIEW = 3;
  const TOP_PICKS_PREVIEW = 6;

  const renderViewAllButton = (to: string) => (
    <button
      onClick={() => navigate(to)}
      className="flex items-center gap-0.5 text-xs font-extrabold text-emerald-600 hover:underline cursor-pointer shrink-0"
    >
      View All
      <ChevronRight className="h-3.5 w-3.5" />
    </button>
  );

  const renderSectionHeader = (
    icon: React.ReactNode,
    title: string,
    subtitle?: string,
    badge?: string,
    viewAllTo?: string,
  ) => (
    <div className="flex items-center justify-between mb-4 select-none">
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-xl bg-slate-100 border border-slate-200 text-emerald-600 shadow-xs">
          {icon}
        </div>
        <div>
          <h2 className="text-sm font-extrabold text-slate-900 tracking-tight font-heading flex items-center gap-2">
            {title}
            {badge && (
              <span className="text-[8px] font-extrabold px-1.5 py-0.5 rounded bg-red-100 text-red-700 tracking-wide uppercase font-semibold">
                {badge}
              </span>
            )}
          </h2>
          {subtitle && <p className="text-[10px] text-slate-500 font-semibold mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {viewAllTo && renderViewAllButton(viewAllTo)}
    </div>
  );

  if (!isServiceable) {
    return (
      <NotServiceableState
        currentLocationName={selectedAddress?.city || selectedAddress?.postalCode || 'your area'}
        onChangeLocationClick={() => {
          setSelectedAddress(DEFAULT_MAHASAMUND_ADDRESS);
        }}
      />
    );
  }

  if (isFeedLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="h-8 w-8 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
        <p className="text-xs text-slate-500 font-semibold">Loading your Mahasamund storefront...</p>
      </div>
    );
  }

  if (isFeedError) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="p-3 rounded-full bg-red-100 text-red-600">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h2 className="text-sm font-bold text-slate-900 font-heading">Failed to Load Storefront</h2>
        <p className="text-xs text-slate-500 max-w-xs">An error occurred while connecting to our Mahasamund servers.</p>
        <button 
          onClick={() => refetchFeed()} 
          className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold rounded-xl cursor-pointer"
        >
          Try Reconnecting
        </button>
      </div>
    );
  }

  const feed = homeFeed!;
  const slides =
    dynamicBanners.length > 0
      ? dynamicBanners
      : [
          {
            id: 'default-hero',
            title: 'Fresh Groceries — Aether Mart Mahasamund',
            imageUrl: '/Fresh_Groceries_Delivered_in_Mahasamund.png',
            linkType: null,
            linkTarget: null,
          },
        ];

  const safeSlideIdx = activeBannerIdx % slides.length;
  const currentBanner = slides[safeSlideIdx];

  const handleBannerClick = (banner: any) => {
    if (!banner?.linkType || !banner?.linkTarget) return;
    if (banner.linkType === 'CATEGORY') {
      navigate(`/c/category/${banner.linkTarget}`);
    } else if (banner.linkType === 'STORE') {
      navigate(`/c/store/${banner.linkTarget}`);
    } else if (banner.linkType === 'PRODUCT') {
      navigate(`/c/product/${banner.linkTarget}`);
    } else if (banner.linkType === 'EXTERNAL') {
      window.open(banner.linkTarget, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <>
      <SEOHead
        title="Aether Mart | Hyperlocal Delivery in Mahasamund"
        description="Aether Mart brings food, groceries, medicines, daily essentials and more to your doorstep in Mahasamund, Chhattisgarh from trusted local businesses."
        canonicalUrl="https://aether-mart-six.vercel.app/c/home"
      />
      <motion.div
        variants={pageTransition}
        initial="initial"
        animate="animate"
        className="space-y-5 sm:space-y-8 pb-12"
      >
        {/* 1. DYNAMIC HERO BANNER CAROUSEL */}
        <section aria-label="Hero Banner" className="select-none relative">
          <div
            onClick={() => handleBannerClick(currentBanner)}
            className={`w-full rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg relative ${
              currentBanner?.linkTarget ? 'cursor-pointer' : ''
            }`}
          >
            <img
              src={currentBanner.imageUrl}
              alt={currentBanner.title || 'Aether Mart Banner'}
              className="w-full h-44 sm:h-56 md:h-72 object-cover transition-all duration-500"
            />
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveBannerIdx((prev) => (prev - 1 + slides.length) % slides.length);
                  }}
                  aria-label="Previous banner"
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer transition-all"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveBannerIdx((prev) => (prev + 1) % slides.length);
                  }}
                  aria-label="Next banner"
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer transition-all"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/35 px-2.5 py-1 rounded-full backdrop-blur-xs">
                  {slides.map((s: any, idx: number) => (
                    <button
                      key={s.id || idx}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveBannerIdx(idx);
                      }}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === safeSlideIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

      {/* 2. Shop by Category */}
      <section aria-label="Browse Categories" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 font-heading">Shop by Category</h2>
          {categories && categories.length > CATEGORY_PREVIEW && renderViewAllButton('/c/categories')}
        </div>
        {/* Responsive grid: 3 cols on mobile, 6 on desktop */}
        <CategoryCircleGrid limit={CATEGORY_PREVIEW} />
      </section>

      {/* 3. Available Stores Near You */}
      <section aria-label="Stores near you" className="space-y-4">
        {feed.nearbyStores.length > 0 ? (
          <div>
            {renderSectionHeader(
              <MapPin className="h-5 w-5 text-emerald-600" />,
              'Available Stores Near You',
              'Top stores delivering in Mahasamund',
              undefined,
              feed.nearbyStores.length > STORE_PREVIEW ? '/c/stores' : undefined,
            )}
            {/* Responsive grid: 1 col on mobile, 3 on desktop */}
            <StoreCardGrid stores={feed.nearbyStores} limit={STORE_PREVIEW} />
          </div>
        ) : (
          <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 text-center space-y-2 select-none">
            <h3 className="text-xs font-bold text-slate-800">No stores available nearby yet</h3>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
              More local Mahasamund stores are coming soon. Explore our top daily picks below.
            </p>
          </div>
        )}
      </section>

      {/* 4. Top Picks for You */}
      {feed.recommendedProducts.length > 0 && (
        <section className="space-y-3">
          {renderSectionHeader(
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />,
            'Top Picks for You',
            'Fresh daily essentials from local stores',
            undefined,
            feed.recommendedProducts.length > TOP_PICKS_PREVIEW ? '/c/category/all' : undefined,
          )}
          {/* compact mode: auto-fill 175px-min cards, never stretches wide */}
          <ProductCardGrid
            products={feed.recommendedProducts}
            limit={TOP_PICKS_PREVIEW}
            compact
          />
        </section>
      )}

    </motion.div>
    </>
  );
};

export default HomeScreen;
