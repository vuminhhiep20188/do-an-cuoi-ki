import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { getModelToken } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';

async function runSeed() {
  console.log('🌱 Bắt đầu seed dữ liệu...\n');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const isReset = process.argv.includes('--reset');

  const UserModel = app.get(getModelToken('User'));
  const CategoryModel = app.get(getModelToken('Category'));
  const ProductModel = app.get(getModelToken('Product'));

  if (isReset) {
    console.log('🗑️  Xóa dữ liệu cũ...');
    await UserModel.deleteMany({});
    await CategoryModel.deleteMany({});
    await ProductModel.deleteMany({});
    console.log('✅ Đã xóa dữ liệu cũ\n');
  }

  // ── 1. CATEGORIES ──────────────────────────────────
  console.log('📁 Seeding categories...');
  const catCount = await CategoryModel.countDocuments();
  if (catCount === 0) {
    const rootCats = await CategoryModel.insertMany([
      { name: 'Nước hoa Nam', slug: 'nuoc-hoa-nam', sortOrder: 1, isActive: true },
      { name: 'Nước hoa Nữ', slug: 'nuoc-hoa-nu', sortOrder: 2, isActive: true },
      { name: 'Nước hoa Unisex', slug: 'nuoc-hoa-unisex', sortOrder: 3, isActive: true },
      { name: 'Set quà tặng', slug: 'set-qua-tang', sortOrder: 4, isActive: true },
    ]);
    const [nam, nu] = rootCats;
    await CategoryModel.insertMany([
      { name: 'Woody', slug: 'nam-woody', parentId: nam._id, sortOrder: 1, isActive: true },
      { name: 'Fresh', slug: 'nam-fresh', parentId: nam._id, sortOrder: 2, isActive: true },
      { name: 'Oriental', slug: 'nam-oriental', parentId: nam._id, sortOrder: 3, isActive: true },
      { name: 'Floral', slug: 'nu-floral', parentId: nu._id, sortOrder: 1, isActive: true },
      { name: 'Gourmand', slug: 'nu-gourmand', parentId: nu._id, sortOrder: 2, isActive: true },
    ]);
    console.log('  ✅ 9 danh mục\n');
  } else {
    console.log('  ⏭  Bỏ qua (đã có dữ liệu)\n');
  }

  // ── 2. USERS ───────────────────────────────────────
  console.log('👤 Seeding users...');
  const userCount = await UserModel.countDocuments();
  if (userCount === 0) {
    const accounts = [
      { email: 'admin@perfumeshop.vn', password: 'Admin@123456', role: 'admin', fullName: 'Administrator' },
      { email: 'manager@perfumeshop.vn', password: 'Manager@123', role: 'manager', fullName: 'Nguyễn Quản Lý' },
      { email: 'sales@perfumeshop.vn', password: 'Sales@123', role: 'staff_sales', fullName: 'Trần Bán Hàng' },
      { email: 'warehouse@perfumeshop.vn', password: 'Warehouse@123', role: 'staff_warehouse', fullName: 'Lê Kho Hàng' },
      { email: 'accountant@perfumeshop.vn', password: 'Account@123', role: 'accountant', fullName: 'Phạm Kế Toán' },
      { email: 'customer@gmail.com', password: 'Customer@123', role: 'customer', fullName: 'Nguyễn Văn A' },
    ];
    for (const u of accounts) {
      const passwordHash = await bcrypt.hash(u.password, 12);
      await UserModel.create({ email: u.email, passwordHash, role: u.role, profile: { fullName: u.fullName }, isActive: true });
    }
    console.log(`  ✅ ${accounts.length} tài khoản\n`);
  } else {
    console.log('  ⏭  Bỏ qua (đã có dữ liệu)\n');
  }

  // ── 3. PRODUCTS ────────────────────────────────────
  console.log('🌸 Seeding products...');
  const prodCount = await ProductModel.countDocuments();
  if (prodCount === 0) {
    const maleId = (await CategoryModel.findOne({ slug: 'nuoc-hoa-nam' }))?._id;
    const femaleId = (await CategoryModel.findOne({ slug: 'nuoc-hoa-nu' }))?._id;
    const unisexId = (await CategoryModel.findOne({ slug: 'nuoc-hoa-unisex' }))?._id;

    const products = [
      {
        name: 'Dior Sauvage EDT 100ml',
        slug: 'dior-sauvage-edt-100ml',
        sku: 'DIOR-SAU-EDT-100',
        barcode: '3348901250528',
        categoryId: maleId,
        brand: 'Dior',
        shortDesc: 'Hương gỗ tươi mát, nam tính và quyến rũ',
        description: 'Dior Sauvage là một trong những mùi hương đại diện của Dior dành cho nam giới. Hương gỗ tươi mát kết hợp với Ambroxan tạo nên sự nam tính và quyến rũ.',
        images: ['https://picsum.photos/seed/dior-sauvage/400/400'],
        tags: ['bestseller', 'woody', 'fresh'],
        attributes: { concentration: 'EDT', gender: 'male', volume: [60, 100, 200], scentFamily: 'Fresh', topNotes: ['Bergamot', 'Peper'], middleNotes: ['Lavender'], baseNotes: ['Ambroxan', 'Cedar'] },
        pricing: { retailPrice: 2800000, wholesalePrice: 2200000, floorPrice: 2000000 },
        inventory: { totalStock: 50, availableStock: 50, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Chanel Bleu de Chanel EDP 100ml',
        slug: 'chanel-bleu-de-chanel-edp-100ml',
        sku: 'CHA-BDC-EDP-100',
        barcode: '3145891072819',
        categoryId: maleId,
        brand: 'Chanel',
        shortDesc: 'Hương gỗ thơm thanh lịch, thương hiệu đẳng cấp',
        description: 'Bleu de Chanel EDP là phiên bản nước hoa nam của Chanel với hương gỗ thơm thanh lịch và sang trọng.',
        images: ['https://picsum.photos/seed/chanel-bleu/400/400'],
        tags: ['luxury', 'woody', 'classic'],
        attributes: { concentration: 'EDP', gender: 'male', volume: [50, 100, 150], scentFamily: 'Woody', topNotes: ['Citrus', 'Mint'], middleNotes: ['Ginger', 'Nutmeg'], baseNotes: ['Sandalwood', 'Cedar', 'Incense'] },
        pricing: { retailPrice: 3800000, wholesalePrice: 3000000, floorPrice: 2700000 },
        inventory: { totalStock: 35, availableStock: 35, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Chanel No.5 EDP 50ml',
        slug: 'chanel-no5-edp-50ml',
        sku: 'CHA-NO5-EDP-50',
        barcode: '3145891254681',
        categoryId: femaleId,
        brand: 'Chanel',
        shortDesc: 'Huyền thoại nước hoa nữ, hương hoa aldehyde',
        description: 'Chanel No.5 là biểu tượng nước hoa nữ huyền thoại, với hương hoa aldehyde tinh tế và sang trọng.',
        images: ['https://picsum.photos/seed/chanel-no5/400/400'],
        tags: ['iconic', 'floral', 'classic'],
        attributes: { concentration: 'EDP', gender: 'female', volume: [35, 50, 100], scentFamily: 'Floral', topNotes: ['Aldehydes', 'Bergamot'], middleNotes: ['Rose', 'Jasmine', 'Iris'], baseNotes: ['Sandalwood', 'Vetiver', 'Musk'] },
        pricing: { retailPrice: 3500000, wholesalePrice: 2800000, floorPrice: 2500000 },
        inventory: { totalStock: 30, availableStock: 30, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'YSL Libre EDP 90ml',
        slug: 'ysl-libre-edp-90ml',
        sku: 'YSL-LIB-EDP-90',
        barcode: '3614273073516',
        categoryId: femaleId,
        brand: 'YSL',
        shortDesc: 'Hương lavender & vanilla, tự do và hiện đại',
        description: 'YSL Libre kết hợp giữa lavender Pháp và vanilla Madagascar, tạo nên mùi hương tự do và quyến rũ.',
        images: ['https://picsum.photos/seed/ysl-libre/400/400'],
        tags: ['modern', 'floral', 'gourmand'],
        attributes: { concentration: 'EDP', gender: 'female', volume: [30, 50, 90], scentFamily: 'Floral', topNotes: ['Mandarin', 'Lavender'], middleNotes: ['Lavender', 'Orange blossom'], baseNotes: ['Madagascar vanilla', 'Musk'] },
        pricing: { retailPrice: 3200000, wholesalePrice: 2600000, floorPrice: 2300000 },
        inventory: { totalStock: 25, availableStock: 25, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Tom Ford Black Orchid EDP 50ml',
        slug: 'tom-ford-black-orchid-edp-50ml',
        sku: 'TF-BO-EDP-50',
        barcode: '888066000024',
        categoryId: unisexId,
        brand: 'Tom Ford',
        shortDesc: 'Hương hoa tối tăm, bí ẩn và sang trọng',
        description: 'Tom Ford Black Orchid là mùi hương unisex với hương hoa lan đen bí ẩn và quyến rũ, biểu tượng của sự sang trọng.',
        images: ['https://picsum.photos/seed/tom-ford-black/400/400'],
        tags: ['luxury', 'oriental', 'unisex'],
        attributes: { concentration: 'EDP', gender: 'unisex', volume: [30, 50, 100], scentFamily: 'Oriental', topNotes: ['Truffle', 'Gardenia'], middleNotes: ['Black Orchid', 'Fruit'], baseNotes: ['Patchouli', 'Vanilla', 'Incense'] },
        pricing: { retailPrice: 4200000, wholesalePrice: 3400000, floorPrice: 3000000 },
        inventory: { totalStock: 8, availableStock: 8, reservedStock: 0, lowStockAlert: 10 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Giorgio Armani Acqua di Gio EDT 100ml',
        slug: 'armani-acqua-di-gio-edt-100ml',
        sku: 'ARM-ADG-EDT-100',
        barcode: '3360372058878',
        categoryId: maleId,
        brand: 'Giorgio Armani',
        shortDesc: 'Hương biển tươi mát, nhẹ nhàng và nam tính',
        description: 'Acqua di Gio là mùi hương biển tươi mát của Giorgio Armani, phù hợp với mọi dịp trong ngày.',
        images: ['https://picsum.photos/seed/armani-acqua/400/400'],
        tags: ['fresh', 'aquatic', 'everyday'],
        attributes: { concentration: 'EDT', gender: 'male', volume: [50, 100, 200], scentFamily: 'Fresh', topNotes: ['Calabrian bergamot', 'Neroli'], middleNotes: ['Aquatic notes', 'Rosemary'], baseNotes: ['Cedarwood', 'Patchouli', 'Musk'] },
        pricing: { retailPrice: 2200000, wholesalePrice: 1750000, floorPrice: 1500000 },
        inventory: { totalStock: 40, availableStock: 40, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Lancôme La Vie Est Belle EDP 75ml',
        slug: 'lancome-la-vie-est-belle-edp-75ml',
        sku: 'LAN-LVEB-EDP-75',
        barcode: '3614272907355',
        categoryId: femaleId,
        brand: 'Lancôme',
        shortDesc: 'Hương hoa ngọt ngào và tươi sáng',
        description: 'La Vie Est Belle của Lancôme là bản tuyên ngôn về hạnh phúc với hương hoa iris và gourmand ngọt ngào.',
        images: ['https://picsum.photos/seed/lancome-lavie/400/400'],
        tags: ['floral', 'gourmand', 'romantic'],
        attributes: { concentration: 'EDP', gender: 'female', volume: [30, 50, 75, 100], scentFamily: 'Floral', topNotes: ['Cassis', 'Pear'], middleNotes: ['Iris', 'Jasmine', 'Orange blossom'], baseNotes: ['Praline', 'Vanilla', 'Patchouli', 'Musk'] },
        pricing: { retailPrice: 2900000, wholesalePrice: 2300000, floorPrice: 2100000 },
        inventory: { totalStock: 28, availableStock: 28, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Versace Eros EDT 100ml',
        slug: 'versace-eros-edt-100ml',
        sku: 'VER-ERO-EDT-100',
        barcode: '8011003818037',
        categoryId: maleId,
        brand: 'Versace',
        shortDesc: 'Hương mint bạc hà và vanilla nam tính mạnh mẽ',
        description: 'Versace Eros là biểu tượng của sức mạnh và vẻ đẹp nam giới với hương mint bạc hà và vanilla.',
        images: ['https://picsum.photos/seed/versace-eros/400/400'],
        tags: ['fresh', 'woody', 'masculine'],
        attributes: { concentration: 'EDT', gender: 'male', volume: [50, 100, 200], scentFamily: 'Fresh', topNotes: ['Mint', 'Green apple', 'Lemon'], middleNotes: ['Tonka bean', 'Ambrette seed', 'Geranium'], baseNotes: ['Vanilla', 'Vetiver', 'Oakmoss', 'Cedarwood'] },
        pricing: { retailPrice: 2100000, wholesalePrice: 1650000, floorPrice: 1400000 },
        inventory: { totalStock: 45, availableStock: 45, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Gucci Bloom EDP 100ml',
        slug: 'gucci-bloom-edp-100ml',
        sku: 'GUC-BLO-EDP-100',
        barcode: '8005610481418',
        categoryId: femaleId,
        brand: 'Gucci',
        shortDesc: 'Hương hoa trắng nồng nàn, nữ tính và tinh tế',
        description: 'Gucci Bloom là hương thơm nữ tính với những bông hoa trắng nồng nàn, mang vẻ đẹp tự nhiên.',
        images: ['https://picsum.photos/seed/gucci-bloom/400/400'],
        tags: ['floral', 'white flowers', 'feminine'],
        attributes: { concentration: 'EDP', gender: 'female', volume: [30, 50, 100], scentFamily: 'Floral', topNotes: ['Rangoon Creeper'], middleNotes: ['Jasmine', 'Tuberose'], baseNotes: ['Sandalwood', 'Musk'] },
        pricing: { retailPrice: 3100000, wholesalePrice: 2500000, floorPrice: 2200000 },
        inventory: { totalStock: 3, availableStock: 3, reservedStock: 0, lowStockAlert: 5 },
        channels: { website: true, pos: true },
        status: 'active',
      },
      {
        name: 'Byredo Gypsy Water EDP 100ml',
        slug: 'byredo-gypsy-water-edp-100ml',
        sku: 'BYR-GW-EDP-100',
        barcode: '7340032800074',
        categoryId: unisexId,
        brand: 'Byredo',
        shortDesc: 'Hương gỗ thông và hổ phách unisex sang trọng',
        description: 'Byredo Gypsy Water là mùi hương unisex niche với hương gỗ thông, hổ phách và vanilla tinh tế.',
        images: ['https://picsum.photos/seed/byredo-gypsy/400/400'],
        tags: ['niche', 'woody', 'unisex', 'luxury'],
        attributes: { concentration: 'EDP', gender: 'unisex', volume: [50, 100, 250], scentFamily: 'Woody', topNotes: ['Bergamot', 'Lemon', 'Pepper'], middleNotes: ['Incense', 'Pine needle', 'Orris'], baseNotes: ['Amber', 'Vanilla', 'Sandalwood'] },
        pricing: { retailPrice: 5200000, wholesalePrice: 4200000, floorPrice: 3800000 },
        inventory: { totalStock: 12, availableStock: 12, reservedStock: 0, lowStockAlert: 3 },
        channels: { website: true, pos: true },
        status: 'active',
      },
    ];

    await ProductModel.insertMany(products);
    console.log(`  ✅ ${products.length} sản phẩm\n`);
  } else {
    console.log('  ⏭  Bỏ qua (đã có dữ liệu)\n');
  }

  console.log('═══════════════════════════════════════════');
  console.log('✅ Seed data hoàn tất!');
  console.log('');
  console.log('📋 Tài khoản test:');
  console.log('  👑 admin@perfumeshop.vn     / Admin@123456  (admin)');
  console.log('  📊 manager@perfumeshop.vn   / Manager@123  (manager)');
  console.log('  🛒 sales@perfumeshop.vn      / Sales@123    (staff_sales)');
  console.log('  📦 warehouse@perfumeshop.vn  / Warehouse@123 (staff_warehouse)');
  console.log('  💰 accountant@perfumeshop.vn / Account@123  (accountant)');
  console.log('  👤 customer@gmail.com        / Customer@123 (customer)');
  console.log('═══════════════════════════════════════════\n');

  await app.close();
}

runSeed().catch((err) => {
  console.error('❌ Seed thất bại:', err.message);
  process.exit(1);
});
