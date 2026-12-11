import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding JimmaPay Verify database...');

  const adminPass = await bcrypt.hash('Admin@Jimma2026!', 12);
  const vendorPass = await bcrypt.hash('Vendor@Jimma2026!', 12);
  const studentPass = await bcrypt.hash('Student@Jimma2026!', 12);

  await prisma.systemConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      activePaymentMode: 'SIMULATION',
      etbToUsdRateMilli: 8,
      defaultExpiryMins: 15,
    },
  });

  // Wallet Addresses (aligned with Rafiki Local Playground: Cloud Nine Wallet & Happy Life Bank)
  const studentWallet1 = await prisma.walletAddress.upsert({
    where: { walletAddressUrl: 'https://cloud-nine-wallet-backend/accounts/gfranklin' },
    update: {},
    create: {
      paymentPointer: '$cloud-nine-wallet-backend/accounts/gfranklin',
      walletAddressUrl: 'https://cloud-nine-wallet-backend/accounts/gfranklin',
      providerName: 'Cloud Nine Wallet (Test FSP)',
      assetCode: 'USD',
      assetScale: 2,
      authServerUrl: 'https://cloud-nine-wallet-auth:3006',
      resourceServerUrl: 'https://cloud-nine-wallet-backend:3000',
      publicName: 'Abebe Bikila (Student Wallet)',
      isSimulated: true,
      simulatedBalanceMinor: 50000n,
    },
  });

  const studentWallet2 = await prisma.walletAddress.upsert({
    where: { walletAddressUrl: 'https://cloud-nine-wallet-backend/accounts/tigist' },
    update: {},
    create: {
      paymentPointer: '$cloud-nine-wallet-backend/accounts/tigist',
      walletAddressUrl: 'https://cloud-nine-wallet-backend/accounts/tigist',
      providerName: 'Cloud Nine Wallet (Test FSP)',
      assetCode: 'USD',
      assetScale: 2,
      authServerUrl: 'https://cloud-nine-wallet-auth:3006',
      resourceServerUrl: 'https://cloud-nine-wallet-backend:3000',
      publicName: 'Tigist Tadesse (Student Wallet)',
      isSimulated: true,
      simulatedBalanceMinor: 40000n,
    },
  });

  const cafeteriaWallet = await prisma.walletAddress.upsert({
    where: { walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-cafeteria' },
    update: {},
    create: {
      paymentPointer: '$happy-life-bank-backend/accounts/ju-cafeteria',
      walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-cafeteria',
      providerName: 'Happy Life Bank (Test FSP)',
      assetCode: 'USD',
      assetScale: 2,
      authServerUrl: 'https://happy-life-bank-auth:4006',
      resourceServerUrl: 'https://happy-life-bank-backend:4000',
      publicName: 'Jimma Campus Main Cafeteria',
      isSimulated: true,
      simulatedBalanceMinor: 120000n,
    },
  });

  const stationeryWallet = await prisma.walletAddress.upsert({
    where: { walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-stationery' },
    update: {},
    create: {
      paymentPointer: '$happy-life-bank-backend/accounts/ju-stationery',
      walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-stationery',
      providerName: 'Happy Life Bank (Test FSP)',
      assetCode: 'USD',
      assetScale: 2,
      authServerUrl: 'https://happy-life-bank-auth:4006',
      resourceServerUrl: 'https://happy-life-bank-backend:4000',
      publicName: 'Abba Jifar Stationery & Books',
      isSimulated: true,
      simulatedBalanceMinor: 85000n,
    },
  });

  const printWallet = await prisma.walletAddress.upsert({
    where: { walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-print' },
    update: {},
    create: {
      paymentPointer: '$happy-life-bank-backend/accounts/ju-print',
      walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-print',
      providerName: 'Happy Life Bank (Test FSP)',
      assetCode: 'USD',
      assetScale: 2,
      authServerUrl: 'https://happy-life-bank-auth:4006',
      resourceServerUrl: 'https://happy-life-bank-backend:4000',
      publicName: 'JU Copy & Print Hub',
      isSimulated: true,
      simulatedBalanceMinor: 42000n,
    },
  });

  const miniMarketWallet = await prisma.walletAddress.upsert({
    where: { walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-minimarket' },
    update: {},
    create: {
      paymentPointer: '$happy-life-bank-backend/accounts/ju-minimarket',
      walletAddressUrl: 'https://happy-life-bank-backend/accounts/ju-minimarket',
      providerName: 'Happy Life Bank (Test FSP)',
      assetCode: 'USD',
      assetScale: 2,
      authServerUrl: 'https://happy-life-bank-auth:4006',
      resourceServerUrl: 'https://happy-life-bank-backend:4000',
      publicName: 'Kitfo & Juice Campus Mini-Market',
      isSimulated: true,
      simulatedBalanceMinor: 67000n,
    },
  });

  // Users
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@jimmapay.edu.et' },
    update: {},
    create: {
      email: 'admin@jimmapay.edu.et',
      passwordHash: adminPass,
      fullName: 'Dr. Dawit Mekonnen (Campus Treasury Admin)',
      role: 'ADMIN',
    },
  });

  const studentUser1 = await prisma.user.upsert({
    where: { email: 'abebe.bikila@ju.edu.et' },
    update: {},
    create: {
      email: 'abebe.bikila@ju.edu.et',
      passwordHash: studentPass,
      fullName: 'Abebe Bikila',
      role: 'STUDENT',
      studentProfile: {
        create: {
          studentIdNumber: 'RU/1042/16',
          department: 'Computer Science & Engineering',
          campus: 'Jimma Institute of Technology (JiT)',
          phoneNumber: '+251911223344',
          defaultWalletId: studentWallet1.id,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'tigist.tadesse@ju.edu.et' },
    update: {},
    create: {
      email: 'tigist.tadesse@ju.edu.et',
      passwordHash: studentPass,
      fullName: 'Tigist Tadesse',
      role: 'STUDENT',
      studentProfile: {
        create: {
          studentIdNumber: 'RU/2198/16',
          department: 'Accounting & Finance',
          campus: 'Main Campus (BECO)',
          phoneNumber: '+251922334455',
          defaultWalletId: studentWallet2.id,
        },
      },
    },
  });

  const cafeteriaOwner = await prisma.user.upsert({
    where: { email: 'cafeteria@ju.edu.et' },
    update: {},
    create: {
      email: 'cafeteria@ju.edu.et',
      passwordHash: vendorPass,
      fullName: 'Kebede Alemu',
      role: 'VENDOR',
    },
  });

  const stationeryOwner = await prisma.user.upsert({
    where: { email: 'stationery@ju.edu.et' },
    update: {},
    create: {
      email: 'stationery@ju.edu.et',
      passwordHash: vendorPass,
      fullName: 'Selamawit Girma',
      role: 'VENDOR',
    },
  });

  const printOwner = await prisma.user.upsert({
    where: { email: 'print@ju.edu.et' },
    update: {},
    create: {
      email: 'print@ju.edu.et',
      passwordHash: vendorPass,
      fullName: 'Biruk Tesfaye',
      role: 'VENDOR',
    },
  });

  const marketOwner = await prisma.user.upsert({
    where: { email: 'minimarket@ju.edu.et' },
    update: {},
    create: {
      email: 'minimarket@ju.edu.et',
      passwordHash: vendorPass,
      fullName: 'Hanna Bekele',
      role: 'VENDOR',
    },
  });

  const pendingOwner = await prisma.user.upsert({
    where: { email: 'repairs@ju.edu.et' },
    update: {},
    create: {
      email: 'repairs@ju.edu.et',
      passwordHash: vendorPass,
      fullName: 'Yonas Desta',
      role: 'VENDOR',
    },
  });

  // Vendors
  const cafeteriaVendor = await prisma.vendor.upsert({
    where: { id: 'vendor_ju_cafeteria' },
    update: {},
    create: {
      id: 'vendor_ju_cafeteria',
      ownerId: cafeteriaOwner.id,
      businessName: 'Jimma Campus Main Cafeteria',
      category: 'Food & Dining',
      campusLocation: 'Main Campus Student Center, Counter 2',
      description: 'Hot meals, Injera specials, tea, and coffee for JU students.',
      status: 'APPROVED',
    },
  });

  await prisma.vendorWallet.upsert({
    where: {
      vendorId_walletAddressId: {
        vendorId: cafeteriaVendor.id,
        walletAddressId: cafeteriaWallet.id,
      },
    },
    update: {},
    create: {
      vendorId: cafeteriaVendor.id,
      walletAddressId: cafeteriaWallet.id,
      isPrimary: true,
      isVerified: true,
    },
  });

  const stationeryVendor = await prisma.vendor.upsert({
    where: { id: 'vendor_ju_stationery' },
    update: {},
    create: {
      id: 'vendor_ju_stationery',
      ownerId: stationeryOwner.id,
      businessName: 'Abba Jifar Stationery & Books',
      category: 'Academic Supplies',
      campusLocation: 'JiT Engineering Block B, Ground Floor',
      description: 'Notebooks, graph paper, calculators, pens, and course handouts.',
      status: 'APPROVED',
    },
  });

  await prisma.vendorWallet.upsert({
    where: {
      vendorId_walletAddressId: {
        vendorId: stationeryVendor.id,
        walletAddressId: stationeryWallet.id,
      },
    },
    update: {},
    create: {
      vendorId: stationeryVendor.id,
      walletAddressId: stationeryWallet.id,
      isPrimary: true,
      isVerified: true,
    },
  });

  const printVendor = await prisma.vendor.upsert({
    where: { id: 'vendor_ju_print' },
    update: {},
    create: {
      id: 'vendor_ju_print',
      ownerId: printOwner.id,
      businessName: 'JU Copy & Print Hub',
      category: 'Printing & Binding',
      campusLocation: 'Central Library Annex, Room 14',
      description: 'Thesis binding, lab manuals, and color laser printing.',
      status: 'APPROVED',
    },
  });

  await prisma.vendorWallet.upsert({
    where: {
      vendorId_walletAddressId: {
        vendorId: printVendor.id,
        walletAddressId: printWallet.id,
      },
    },
    update: {},
    create: {
      vendorId: printVendor.id,
      walletAddressId: printWallet.id,
      isPrimary: true,
      isVerified: true,
    },
  });

  const marketVendor = await prisma.vendor.upsert({
    where: { id: 'vendor_ju_minimarket' },
    update: {},
    create: {
      id: 'vendor_ju_minimarket',
      ownerId: marketOwner.id,
      businessName: 'Kitfo & Juice Campus Mini-Market',
      category: 'Mini-Market & Essentials',
      campusLocation: 'Male Dormitory Zone, Kiosk 5',
      description: 'Fresh mango juice, bottled water, snacks, and toiletries.',
      status: 'APPROVED',
    },
  });

  await prisma.vendorWallet.upsert({
    where: {
      vendorId_walletAddressId: {
        vendorId: marketVendor.id,
        walletAddressId: miniMarketWallet.id,
      },
    },
    update: {},
    create: {
      vendorId: marketVendor.id,
      walletAddressId: miniMarketWallet.id,
      isPrimary: true,
      isVerified: true,
    },
  });

  await prisma.vendor.upsert({
    where: { id: 'vendor_ju_repairs' },
    update: {},
    create: {
      id: 'vendor_ju_repairs',
      ownerId: pendingOwner.id,
      businessName: 'Hirmata Tech Repairs',
      category: 'Electronics & Repair',
      campusLocation: 'Main Gate Arcade',
      description: 'Laptop and mobile repair services pending campus verification.',
      status: 'PENDING',
    },
  });

  // Demo Products
  const productSeeds = [
    {
      id: 'prod_cafe_1',
      vendorId: cafeteriaVendor.id,
      name: 'Beyaynetu Lunch Special',
      description: 'Full vegetarian platter with fresh injera and shiro',
      priceMinor: 9500n,
    },
    {
      id: 'prod_cafe_2',
      vendorId: cafeteriaVendor.id,
      name: 'Jimma Macchiato & Pastry',
      description: 'Locally roasted Ethiopian coffee macchiato + croissant',
      priceMinor: 5500n,
    },
    {
      id: 'prod_stat_1',
      vendorId: stationeryVendor.id,
      name: '100-Page Spiral Lab Notebook',
      description: 'A4 ruled hardcover laboratory notebook',
      priceMinor: 12000n,
    },
    {
      id: 'prod_print_1',
      vendorId: printVendor.id,
      name: 'Course Handout Print & Spiral Bind',
      description: '60 pages duplex B&W + clear cover binding',
      priceMinor: 7500n,
    },
    {
      id: 'prod_mkt_1',
      vendorId: marketVendor.id,
      name: 'Fresh Mango Juice + 1L Water',
      description: 'Chilled natural mango juice and bottled spring water',
      priceMinor: 6500n,
    },
  ];

  for (const p of productSeeds) {
    await prisma.vendorProduct.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        vendorId: p.vendorId,
        name: p.name,
        description: p.description,
        priceMinor: p.priceMinor,
        assetCode: 'ETB',
        assetScale: 2,
      },
    });
  }

  // Sample Orders (1 Verified PAID, 1 Active Awaiting Payment, 1 Not Confirmed sample)
  const existingSample = await prisma.order.findUnique({
    where: { orderReference: 'JPV-DEMO-PAID-001' },
  });

  if (!existingSample) {
    const paidIncomingId =
      'https://happy-life-bank-backend:4000/incoming-payments/sim_demo_paid_001';
    const activeToken = 'demo_qr_cafeteria_002';
    const baseAppUrl = (
      process.env.APP_URL ||
      (process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : 'http://localhost:3000')
    ).replace(/\/$/, '');
    const activeUrl = `${baseAppUrl}/pay/${activeToken}`;
    const activeQrDataUrl = await QRCode.toDataURL(activeUrl, { width: 320, margin: 2 });

    const paidOrder = await prisma.order.create({
      data: {
        orderReference: 'JPV-DEMO-PAID-001',
        vendorId: cafeteriaVendor.id,
        studentUserId: studentUser1.id,
        title: 'Beyaynetu Lunch Special (Sample Verified)',
        description: 'Sample verified campus cafeteria order',
        displayAmountMinor: 9500n,
        displayCurrency: 'ETB',
        displayScale: 2,
        settlementAmountMinor: 76n,
        settlementAssetCode: 'USD',
        settlementAssetScale: 2,
        status: 'PAID',
        paymentMode: 'SIMULATION',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        paidAt: new Date(Date.now() - 45 * 60 * 1000),
      },
    });

    const paidInc = await prisma.incomingPayment.create({
      data: {
        orderId: paidOrder.id,
        vendorId: cafeteriaVendor.id,
        walletAddressId: cafeteriaWallet.id,
        openPaymentsResourceId: paidIncomingId,
        resourceServerUrl: cafeteriaWallet.resourceServerUrl,
        incomingAmountMinor: 76n,
        receivedAmountMinor: 76n,
        assetCode: 'USD',
        assetScale: 2,
        completed: true,
        externalRef: 'JPV-DEMO-PAID-001',
        consumedByOrderId: paidOrder.id,
        lastCheckedAt: new Date(Date.now() - 45 * 60 * 1000),
      },
    });

    await prisma.order.update({
      where: { id: paidOrder.id },
      data: { consumedIncomingPaymentId: paidInc.id },
    });

    await prisma.verificationAttempt.create({
      data: {
        orderId: paidOrder.id,
        vendorId: cafeteriaVendor.id,
        incomingPaymentId: paidInc.id,
        triggerSource: 'WEBHOOK',
        outcome: 'CONFIRMED',
        expectedAmountMinor: 76n,
        observedAmountMinor: 76n,
        expectedCurrency: 'USD',
        observedCurrency: 'USD',
        vendorMatched: true,
        resourceMatched: true,
        notPreviouslyConsumed: true,
        notExpired: true,
        incomingCompleted: true,
        details: { sample: true, note: 'Verified demo transaction' },
      },
    });

    await prisma.verificationLog.create({
      data: {
        orderId: paidOrder.id,
        vendorId: cafeteriaVendor.id,
        step: 'INDEPENDENT_VERIFICATION',
        status: 'PASS',
        message: 'Sample order verified against vendor incoming payment',
      },
    });

    // Active QR Order ready to scan in Demo Center or Student Portal
    const activeOrder = await prisma.order.create({
      data: {
        orderReference: 'JPV-DEMO-OPEN-002',
        vendorId: stationeryVendor.id,
        title: '100-Page Spiral Lab Notebook',
        description: 'Ready to scan & pay via Student Portal or two-device QR',
        displayAmountMinor: 12000n,
        displayCurrency: 'ETB',
        displayScale: 2,
        settlementAmountMinor: 96n,
        settlementAssetCode: 'USD',
        settlementAssetScale: 2,
        status: 'AWAITING_PAYMENT',
        paymentMode: 'SIMULATION',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        metadata: { qrDataUrl: activeQrDataUrl },
      },
    });

    await prisma.paymentRequest.create({
      data: {
        orderId: activeOrder.id,
        token: activeToken,
        qrPayload: activeUrl,
        paymentUrl: activeUrl,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.incomingPayment.create({
      data: {
        orderId: activeOrder.id,
        vendorId: stationeryVendor.id,
        walletAddressId: stationeryWallet.id,
        openPaymentsResourceId:
          'https://happy-life-bank-backend:4000/incoming-payments/sim_demo_open_002',
        resourceServerUrl: stationeryWallet.resourceServerUrl,
        incomingAmountMinor: 96n,
        receivedAmountMinor: 0n,
        assetCode: 'USD',
        assetScale: 2,
        completed: false,
        externalRef: 'JPV-DEMO-OPEN-002',
      },
    });

    await prisma.auditLog.create({
      data: {
        actorUserId: adminUser.id,
        actorRole: 'ADMIN',
        action: 'SYSTEM_SEEDED',
        entityType: 'SystemConfig',
        entityId: 'default',
        newState: 'SIMULATION',
        metadata: { campus: 'Jimma University' },
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
