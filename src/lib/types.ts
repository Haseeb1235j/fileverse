// Shared client-side types for FileVerse SPA

export interface Profile {
  id: string
  email: string
  fullName: string | null
  username: string | null
  avatarUrl: string | null
  role: 'buyer' | 'seller' | 'admin'
  bio: string | null
  country: string | null
}

export interface SellerProfile {
  id: string
  userId: string
  storeName: string
  storeSlug: string
  storeDescription: string | null
  bio: string | null
  profileImage: string | null
  logoUrl: string | null
  bannerUrl: string | null
  bannerGradient: string | null
  country: string | null
  socialLinks: string
  contactEmail: string | null
  sellerStatus: string
  verificationStatus: string
  rating: number
  totalSales: number
  totalEarnings: number
  platformFeePercent: number
  stripeAccountStatus: string
  stripeChargesEnabled: boolean
  stripePayoutsEnabled: boolean
  stripeOnboardingComplete: boolean
  stripeDetailsSubmitted?: boolean
  stripeLastSyncedAt?: string | null
}

export interface Product {
  id: string
  sellerId: string
  title: string
  slug: string
  shortDescription: string | null
  description: string | null
  category: string | null
  productType: string | null
  price: number
  currency: string
  coverImageUrl: string | null
  previewUrl: string | null
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'suspended'
  isFeatured: boolean
  isFree: boolean
  tags: string
  fileCount: number
  downloadCount: number
  salesCount: number
  ratingAverage: number
  ratingCount: number
  licenseType: string
  commercialUseAllowed: boolean
  secureDownload: boolean
  licenseIncluded: boolean
  refundPolicy: string | null
  // Product Builder Studio fields
  previewType?: string | null
  previewText?: string | null
  previewImages?: string
  previewFilePath?: string | null
  demoAvailable?: boolean
  readmePreview?: string | null
  coverGradient?: string | null
  paidFileName?: string | null
  paidFilePath?: string | null
  paidFileSize?: number | null
  paidFileType?: string | null
  listingQualityScore?: number
  createdAt: string
  updatedAt: string
  seller?: Partial<SellerProfile> & { verificationStatus?: string }
}

export interface ProductFile {
  id: string
  fileName: string | null
  filePath: string | null
  mimeType: string | null
  fileSize: number | null
  isPreview: boolean
  storageBucket: string | null
}

export interface Review {
  id: string
  buyerId: string
  productId: string
  rating: number
  comment: string | null
  buyerName: string | null
  createdAt: string
}

export interface Purchase {
  id: string
  buyerId: string
  productId: string
  sellerId: string
  amount: number
  currency: string
  platformFee: number
  sellerEarning: number
  paymentStatus: 'pending' | 'paid' | 'refunded' | 'disputed' | 'failed'
  paymentProvider: string | null
  receiptId: string | null
  paymentReference: string | null
  stripeSessionId?: string | null
  createdAt: string
  product?: Product
  receipt?: Receipt | null
  licenseKey?: LicenseKey | null
  refundRequest?: RefundRequest | null
}

export interface Receipt {
  id: string
  purchaseId: string
  receiptNo: string
  buyerName: string | null
  sellerName: string | null
  productName: string | null
  amount: number
  currency: string
  platformFee: number
  sellerEarning: number
  createdAt: string
}

export interface LicenseKey {
  id: string
  purchaseId: string
  key: string
  productId: string
  buyerId: string
  licenseType: string
}

export interface RefundRequest {
  id: string
  purchaseId: string
  buyerId: string
  reason: string
  details: string | null
  status: 'open' | 'approved' | 'rejected' | 'processed'
  amount: number | null
  adminNote: string | null
  createdAt: string
}

export interface WishlistItem {
  id: string
  productId: string
  product: Product
  createdAt: string
}

export interface AffiliateLink {
  id: string
  sellerId: string
  productId: string
  code: string
  commissionPercent: number
  status: string
  createdAt: string
  product?: { title: string; slug: string }
  totalClicks?: number
  totalConversions?: number
  totalCommission?: number
  pendingCommission?: number
  paidCommission?: number
}

export interface CopyrightClaim {
  id: string
  productId: string
  claimType: string
  proofUrl: string | null
  details: string | null
  status: string
  resolutionNote: string | null
  createdAt: string
  product?: { title: string; slug: string }
}

export interface SafeModeStatus {
  marketplaceEnabled: boolean
  checkoutEnabled: boolean
  sellerUploadsEnabled: boolean
  downloadsEnabled: boolean
  maintenanceMessage: string
}

export interface AuthState {
  profile: Profile | null
  seller: SellerProfile | null
  loading: boolean
}
