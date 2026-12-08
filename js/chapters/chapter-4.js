// ============================================================
// Chapter 4 — Storage and Retrieval
// منبع: Designing Data-Intensive Applications (ویرایش دوم، ۲۰۲۶)
// مؤلفان: مارتین کلپمن و کریس ریکومینی
// ============================================================
CHAPTERS.push({
  id: 4,
  title: 'Storage and Retrieval',
  badge: 'فصل چهارم',
  quote: 'One of the miseries of life is that everybody names things a little bit wrong. And so it makes everything a little harder to understand in the world than it would be if it were named differently. A computer does not primarily compute in the sense of doing arithmetic. […] They primarily are filing systems.',
  quoteAuthor: 'Richard Feynman — Idiosyncratic Thinking seminar (1985)',
  topics: [
    '📝 Append-Only Log & Hash Index',
    '📦 SSTables & Sparse Indexes',
    '🌳 Memtable, LSM-Trees & Compaction',
    '🔎 Bloom Filters',
    '🔌 Embedded Storage Engines',
    '🌲 B-Trees, WAL & Copy-on-Write',
    '⚖️ B-Trees vs LSM-Trees',
    '💿 SSDs, GC & Write Amplification',
    '🏷️ Secondary, Clustered & Heap Indexes',
    '⚡ In-Memory Databases',
    '☁️ Cloud Data Warehouses & Lakehouse',
    '📊 Column-Oriented Storage & Bitmaps',
    '🚀 JIT Compilation & Vectorization',
    '🧊 Materialized Views & Data Cubes',
    '🗺️ Multidimensional & Full-Text Search',
    '🧠 Vector Embeddings (IVF & HNSW)'
  ],
  questions: [
    {
      id: 1,
      q: 'چرا دانستن ساختار داخلی Storage Engine مهم است و Trade-off بنیادی Indexها در پایگاه داده چیست؟',
      a: `در بنیادی‌ترین سطح، پایگاه داده دو وظیفه دارد: ذخیره داده هنگام دریافت، و بازگرداندن آن هنگام پرس‌وجو. هرچند توسعه‌دهنده معمولاً موتور ذخیره‌سازی را از صفر نمی‌نویسد، اما برای <strong>انتخاب موتور مناسب</strong> (بین OLTP و OLAP یا بین B-Tree و LSM) و <strong>تنظیم پارامترهای کارایی (Tuning)</strong> باید بداند زیر کاپوت چه می‌گذرد.<br><br>
      <strong>ساده‌ترین دیتابیس جهان (Append-Only Log):</strong><br>
      دو تابع Bash زیر یک Key-Value Store را پیاده می‌کنند:<br>
      <code>db_set() { echo "$1,$2" >> database; }</code><br>
      <code>db_get() { grep "^$1," database | sed -e "s/^$1,//" | tail -n 1; }</code><br>
      <ul>
        <li><strong>نوشتن (db_set):</strong> بسیار سریع است چون فقط به انتهای فایل اضافه (Append) می‌کند. در کتاب، واژه <strong>Log</strong> به هر دنباله append-only از رکوردها روی دیسک (متنی یا باینری) گفته می‌شود.</li>
        <li><strong>خواندن (db_get):</strong> فاجعه است! با هزینه <code>O(n)</code> کل فایل را از ابتدا تا انتها اسکن می‌کند تا آخرین مقدار کلید را بیابد.</li>
      </ul>
      <strong>Trade-off بنیادی Index:</strong><br>
      <strong>Index</strong> یک ساختار داده اضافی و مشتق‌شده (Derived) از داده اصلی است که خواندن را سریع می‌کند اما محتوای داده را تغییر نمی‌دهد. در مقابل، <strong>هر Index فضای دیسک اضافه مصرف می‌کند و نوشتن را کند می‌سازد</strong>؛ چون هنگام هر Write باید ساختار Index هم به‌روز شود. به همین دلیل دیتابیس‌ها همه‌چیز را پیش‌فرض ایندکس نمی‌کنند و انتخاب ایندکس بر عهده مهندس است.`
    },
    {
      id: 2,
      q: 'شاخص Hash Map درون‌حافظه‌ای روی فایل Append-Only چگونه کار می‌کند و چه ۴ محدودیت اساسی دارد؟',
      a: `برای سریع‌کردن خواندن روی همان فایل append-only، می‌توان یک <strong>Hash Map در RAM</strong> نگه داشت که هر کلید را به Byte Offset آخرین مقدار آن در فایل نگاشت کند (مبنای موتور ذخیره‌سازی Bitcask در Riak).<br><br>
      هنگام نوشتن، رکورد جدید به فایل append می‌شود و offset کلید در Hash Map آپدیت می‌گردد. هنگام خواندن، با یک seek مستقیم از دیسک (یا بدون I/O اگر در کش فایل‌سیستم باشد) مقدار خوانده می‌شود.<br><br>
      <strong>۴ محدودیت اساسی این روش:</strong>
      <ol>
        <li><strong>رشد بی‌پایان دیسک:</strong> اگر کلیدی مدام آپدیت شود، نسخه‌های قدیمی روی دیسک باقی می‌مانند (باید فایل را به سگمنت‌ها شکست و Compaction انجام داد).</li>
        <li><strong>راه‌اندازی مجدد (Restart) کند:</strong> Hash Map درون‌حافظه‌ای با ری‌استارت از بین می‌رود و بازسازی آن با اسکن کل فایل لاگ بسیار زمان‌بر است.</li>
        <li><strong>محدودیت ظرفیت RAM:</strong> جدول هش باید کامل در حافظه جا شود. پیاده‌سازی Hash Map کارآمد روی دیسک به خاطر I/O تصادفی زیاد، گرانی تغییر سایز و پیچیدگی Hash Collision بسیار دشوار است.</li>
        <li><strong>عدم کارایی Range Query:</strong> امکان اسکن کارآمد یک بازه کلیدها (مثلاً کلیدهای <code>10000</code> تا <code>19999</code>) وجود ندارد؛ باید هر کلید را تک‌تک در Hash Map جستجو کرد.</li>
      </ol>`
    },
    {
      id: 3,
      q: 'فرمت SSTable (Sorted Strings Table) چیست و مفهوم Sparse Index چگونه مشکل فضای RAM را حل می‌کند؟',
      a: `به جای استفاده از Hash Map، موتورهای لاگ‌محور مدرن داده‌ها را در ساختارهای <strong>مرتب‌شده بر اساس کلید (Sorted by Key)</strong> ذخیره می‌کنند. فرمت <strong>SSTable</strong> فایل‌هایی از جفت‌های کلید-مقدار است که بر اساس کلید مرتب شده‌اند و هر کلید حداکثر یک‌بار در هر فایل ظاهر می‌شود.<br><br>
      <strong>مزایای SSTable نسبت به فایل لاگ ساده با Hash Index:</strong>
      <ul>
        <li><strong>شاخص تُنُک (Sparse Index):</strong> دیگر نیازی به نگهداری همه کلیدها در RAM نیست. جفت‌های کلید-مقدار در بلاک‌هایی با حجم چند کیلوبایت گروه‌بندی می‌شوند و در Sparse Index (مثلاً یک B-tree تغییرناپذیر یا Trie) فقط <strong>کلید اول هر بلاک</strong> ذخیره می‌شود.</li>
        <li><strong>نحوه جستجو:</strong> اگر دنبال کلید <code>handiwork</code> باشید و بین <code>handbag</code> و <code>handsome</code> قرار بگیرد، به offset بلاک <code>handbag</code> می‌روید و فقط همان بلاک چندکیلوبایتی را اسکن می‌کنید.</li>
        <li><strong>فشرده‌سازی بلاک‌ها:</strong> هر بلاک قبل از ذخیره فشرده می‌شود؛ این کار علاوه بر صرفه‌جویی در فضای دیسک، مصرف پهنای باند I/O را به هزینه اندک CPU کاهش می‌دهد.</li>
        <li><strong>پشتیبانی از Range Query:</strong> چون کلیدها مرتب‌اند، خواندن بازه‌ای از کلیدها بسیار ساده می‌شود.</li>
      </ul>`
    },
    {
      id: 4,
      q: 'چگونگی نوشتن، خواندن، حذف (Tombstone) و ادغام (Compaction) در LSM-Tree را توضیح دهید.',
      a: `موتورهای <strong>LSM-Tree (Log-Structured Merge-Tree)</strong> — الهام‌گرفته از مقاله Bigtable گوگل و استفاده‌شده در RocksDB، Cassandra، ScyllaDB و HBase — ترکیبی از لاگ append-only و فایل‌های مرتب SSTable هستند:<br><br>
      <ul>
        <li><strong>۱. نوشتن در Memtable و WAL:</strong> هر Write به یک ساختار مرتب درون‌حافظه‌ای به نام <strong>Memtable</strong> (مانند Red-Black Tree، Skip List یا Trie) اضافه می‌شود تا کلیدها به هر ترتیبی درج شده ولی مرتب بمانند. هم‌زمان برای جلوگیری از از دست رفتن داده در زمان Crash، هر نوشتن بلافاصله به یک <strong>لاگ روی دیسک (WAL)</strong> با Checksum (برای تشخیص رکوردهای نیمه‌کاره) append می‌شود.</li>
        <li><strong>۲. Flush به SSTable:</strong> وقتی حجم Memtable از آستانه‌ای (معمولاً چند مگابایت) گذشت، به صورت مرتب به عنوان جدیدترین Segment (فایل SSTable تغییرناپذیر) روی دیسک نوشته می‌شود و لاگ WAL متناظرش دور انداخته می‌شود. هم‌زمان نوشتن‌های جدید به یک Memtable تازه می‌روند.</li>
        <li><strong>۳. مسیر خواندن (Read Path):</strong> جستجوی کلید ابتدا در Memtable، سپس جدیدترین SSTable و به ترتیب تا قدیمی‌ترین Segment انجام می‌شود.</li>
        <li><strong>۴. حذف با Tombstone:</strong> برای حذف یک کلید، یک رکورد ویژه حذف به نام <strong>Tombstone</strong> در Memtable/لاگ درج می‌شود. هنگام ادغام، Tombstone باعث حذف نسخه‌های قدیمی‌تر کلید می‌شود و پس از رسیدن به قدیمی‌ترین Segment خودش نیز دور انداخته می‌شود.</li>
        <li><strong>۵. Compaction در پس‌زمینه:</strong> Segmentهای قدیمی مثل الگوریتم Mergesort موازی و با حداقل حافظه با هم ادغام می‌شوند؛ فقط جدیدترین مقدار هر کلید نگه داشته می‌شود و پس از اتمام، فایل‌های ورودی قبلی پاک می‌شوند.</li>
      </ul>
      <div style="margin-top:0.5rem;opacity:0.85;">نکته ویرایش دوم: چون Segmentها تغییرناپذیر (Immutable) هستند، برای ذخیره در <strong>Object Storage</strong> (مثل SlateDB و Delta Lake) نیز ایده‌آل‌اند و Crash Recovery در آن‌ها بسیار ساده است.</div>`
    },
    {
      id: 5,
      q: 'Bloom Filter چیست، چگونه کار می‌کند و چرا False Positive در LSM-Tree مشکلی ایجاد نمی‌کند؟',
      a: `در LSM-Tree، جستجوی کلیدی که اصلاً در دیتابیس وجود ندارد (یا خیلی وقت پیش نوشته شده) می‌تواند کند باشد، چون موتور باید چندین فایل SSTable را بررسی کند. <strong>Bloom Filter</strong> یک ساختار داده احتمالاتی (Probabilistic) و بسیار فشرده است که در کنار هر SSTable ذخیره می‌شود تا سریعاً تشخیص دهد آیا یک کلید در آن فایل وجود دارد یا خیر.<br><br>
      <strong>نحوه کارکرد:</strong>
      <ul>
        <li>یک آرایه بیتی (Bitmap) داریم که ابتدا همه بیت‌هایش صفر است.</li>
        <li>برای هر کلید داخل SSTable، چند تابع هش محاسبه شده و اندیس‌های متناظر در Bitmap برابر <code>1</code> می‌شوند.</li>
        <li>هنگام پرس‌وجو، همان هش‌ها برای کلید درخواستی محاسبه و بیت‌ها با عملیات Bitwise بسیار سریع CPU چک می‌شوند.</li>
      </ul>
      <strong>قاعده کلیدی (No False Negatives):</strong><br>
      اگر حتی یکی از بیت‌ها <code>0</code> باشد، <strong>۱۰۰٪ مطمئنیم کلید در SSTable نیست</strong> و با خیال راحت از آن Segment عبور می‌کنیم. اما اگر همه بیت‌ها <code>1</code> باشند، کلید «احتمالاً» وجود دارد (ممکن است به خاطر تداخل با کلیدهای دیگر <strong>False Positive</strong> رخ داده باشد).<br><br>
      <strong>اعداد سرانگشتی کتاب:</strong> با اختصاص <strong>۱۰ بیت به ازای هر کلید</strong>، احتمال False Positive حدود <strong>۱٪</strong> است و با هر ۵ بیت اضافه، این احتمال ۱۰ برابر کاهش می‌یابد.<br><br>
      <strong>چرا False Positive بی‌خطر است؟</strong> در صورت False Positive، موتور به سراغ Sparse Index و بلاک SSTable می‌رود، می‌بیند کلید آنجا نیست، و جستجو را در Segment قدیمی‌تر ادامه می‌دهد — فقط کمی کار اضافه انجام شده و صحت داده حفظ می‌شود.`
    },
    {
      id: 6,
      q: 'تفاوت دو استراتژی Compaction در LSM-Tree یعنی Size-Tiered و Leveled چیست؟',
      a: `انتخاب زمان و نحوه ادغام SSTableها تأثیر مستقیمی بر کارایی خواندن، نوشتن و فضای دیسک دارد:<br><br>
      <table>
        <tr><th>ویژگی</th><th style="color:#fb923c;">Size-Tiered Compaction</th><th style="color:#4ade80;">Leveled Compaction</th></tr>
        <tr><td>سازوکار</td><td>SSTableهای کوچک‌تر و جدیدتر در سگمنت‌های بزرگ‌تر و قدیمی‌تر ادغام می‌شوند (مثلاً چهار فایل ۲۵۶MB به یک فایل ۸۹۸MB)</td><td>سایز SSTableها ثابت می‌ماند و در سطوح <code>L0, L1, L2...</code> سازماندهی می‌شوند؛ از L1 به بعد فایل‌ها بر اساس بازه کلید پارتیشن (Key-Range Partitioned) هستند</td></tr>
        <tr><td>نحوه ادغام</td><td>ادغام چند فایل هم‌اندازه در یک فایل بزرگ</td><td>وقتی سطح <code>i</code> از حد مجاز گذشت، یک یا چند فایل با فایل‌های هم‌پوشان سطح <code>i+1</code> ادغام و از سطح <code>i</code> حذف می‌شوند</td></tr>
        <tr><td>بهترین بار کاری</td><td><strong>Write-Heavy</strong> (نوشتن زیاد، خواندن کم)</td><td><strong>Read-Heavy</strong> یا آپدیت مکرر تعداد کمی کلید داغ</td></tr>
        <tr><td>فضای دیسک موقت</td><td>زیاد (برای ادغام فایل‌های خیلی بزرگ فضای موقت زیادی لازم است)</td><td>کمتر و تدریجی‌تر (Incremental)</td></tr>
        <tr><td>کارایی خواندن</td><td>کندتر (باید فایل‌های بیشتری چک شوند)</td><td>بهتر (به‌جز L0، در هر سطح حداکثر یک فایل بازه کلید را دارد)</td></tr>
      </table>`
    },
    {
      id: 7,
      q: 'موتورهای ذخیره‌سازی توکار (Embedded Storage Engines) چه تفاوتی با دیتابیس‌های Client/Server دارند و چه کاربردهایی دارند؟',
      a: `برخلاف دیتابیس‌های مرسوم که به عنوان یک سرویس مجزا روی شبکه کوئری می‌پذیرند، <strong>Embedded Databases</strong> کتابخانه‌هایی هستند که مستقیماً درون همان پردازش (Process) کد اپلیکیشن اجرا می‌شوند، با فراخوانی توابع عادی کار می‌کنند و فایل‌های دیسک محلی را می‌خوانند و می‌نویسند.<br><br>
      <strong>مثال‌های شاخص:</strong> RocksDB، SQLite، LMDB، DuckDB و KùzuDB.<br><br>
      <strong>چه زمانی انتخاب مناسبی هستند؟</strong>
      <ul>
        <li><strong>اپلیکیشن‌های موبایل:</strong> برای نگهداری داده‌های محلی کاربر روی دستگاه.</li>
        <li><strong>بک‌اند تک‌ماشینی:</strong> وقتی حجم داده در یک ماشین جا می‌شود و تراکنش‌های هم‌زمان زیادی از کلاینت‌های متعدد وجود ندارد.</li>
        <li><strong>معماری Multi-Tenant ایزوله:</strong> در سیستم‌هایی که هر Tenant کوچک و کاملاً مستقل از بقیه است (بدون نیاز به کوئری ترکیبی بین Tenantها)، می‌توان برای هر Tenant یک دیتابیس توکار مجزا نگه داشت (مانند تجربه Bluesky در استفاده از یک SQLite به ازای هر کاربر).</li>
      </ul>`
    },
    {
      id: 8,
      q: 'ساختار B-Tree چگونه کار می‌کند و چرا عمق آن معمولاً به ۳ یا ۴ سطح محدود می‌ماند؟',
      a: `<strong>B-Tree</strong> (معرفی‌شده در ۱۹۷۰) استانداردترین ساختار ایندکس در تقریباً تمام دیتابیس‌های رابطه‌ای و بسیاری از غیررابطه‌ای‌هاست. برخلاف سگمنت‌های متغیر و تغییرناپذیر LSM، درخت B-Tree دیسک را به <strong>صفحات با اندازه ثابت (Pages / Blocks)</strong> — سنتی ۴ KiB، و امروزه ۸ KiB در PostgreSQL و ۱۶ KiB در MySQL — تقسیم می‌کند و صفحات را <strong>درجا (In-Place)</strong> بازنویسی می‌کند.<br><br>
      <strong>اجزا و نحوه کارکرد:</strong>
      <ul>
        <li>هر صفحه با یک <strong>Page Number</strong> شناسایی می‌شود که معادل پوینتر روی دیسک است.</li>
        <li><strong>صفحه ریشه (Root) و صفحات میانی:</strong> شامل کلیدهای مرزی و ارجاع به صفحات فرزند برای هر بازه کلید هستند.</li>
        <li><strong>صفحات برگ (Leaf Pages):</strong> شامل کلیدهای منفرد به همراه مقدار (Inline) یا ارجاع به صفحه/آدرس مقدارند.</li>
        <li><strong>Branching Factor:</strong> تعداد ارجاعات به فرزندان در هر صفحه (در عمل چند صد عدد).</li>
      </ul>
      <strong>درج و تقسیم صفحه (Page Split):</strong><br>
      برای افزودن کلید جدید، اگر صفحه برگ پر باشد، به دو صفحه نیمه‌پر شکسته (Split) می‌شود و صفحه والد با کلید مرزی جدید آپدیت می‌گردد (این تقسیم ممکن است تا ریشه بالا برود و ریشه جدیدی بسازد).<br><br>
      <strong>چرا عمق کم است؟</strong> این الگوریتم توازن درخت را با عمق <code>O(log n)</code> تضمین می‌کند. یک B-Tree چهارسطحی با صفحات ۴ KiB و Branching Factor برابر ۵۰۰ می‌تواند تا <strong>۲۵۰ ترابایت</strong> داده ذخیره کند!`
    },
    {
      id: 9,
      q: 'چرا نوشتن درجا در B-Tree در برابر Crash آسیب‌پذیر است و چگونه با WAL، Copy-on-Write و واریانت‌های دیگر ایمن و سریع می‌شود؟',
      a: `عملیات پایه B-Tree بازنویسی درجا (Overwrite) صفحات است. هنگام <strong>Page Split</strong> باید چندین صفحه هم‌زمان تغییر کنند. اگر دیتابیس وسط کار Crash کند، ممکن است صفحه جدید نوشته شده باشد ولی والدش هنوز به آن اشاره نکند (<strong>Orphan Page</strong>) و درخت خراب شود. همچنین اگر سخت‌افزار نتواند کل صفحه را اتمیک بنویسد، صفحه نیمه‌نوشته‌شده (<strong>Torn Page</strong>) رخ می‌دهد.<br><br>
      <strong>راه‌حل‌های پایداری (Reliability):</strong>
      <ul>
        <li><strong>Write-Ahead Log (WAL):</strong> یک فایل append-only روی دیسک که هر تغییر B-Tree <em>قبل</em> از اعمال روی صفحات درخت باید در آن نوشته و با <code>fsync</code> روی دیسک تثبیت شود (در فایل‌سیستم‌ها به آن Journaling می‌گویند). صفحات تغییریافته ابتدا در RAM بافر می‌شوند و در صورت Crash از روی WAL بازیابی می‌شوند.</li>
        <li><strong>طرح Copy-on-Write (مانند LMDB):</strong> به جای بازنویسی صفحه و نگه داشتن WAL، صفحه تغییریافته در یک مکان جدید نوشته می‌شود و نسخه جدید صفحات والد نیز با اشاره به مکان تازه ساخته می‌شوند (این روش برای Snapshot Isolation هم عالی است).</li>
      </ul>
      <strong>بهینه‌سازی‌های مرسوم در واریانت‌های B-Tree:</strong>
      <ul>
        <li><strong>اختصار کلیدها (Key Abbreviation):</strong> در صفحات میانی فقط بخشی از کلید که برای مرز بازه‌ها کافی است ذخیره می‌شود تا Branching Factor بالاتر برود.</li>
        <li><strong>چیدمان ترتیبی برگ‌ها و Sibling Pointers:</strong> اتصال صفحات برگ به همسایه‌های چپ و راست تا Range Scan بدون بازگشت مداوم به صفحات والد انجام شود.</li>
      </ul>`
    },
    {
      id: 10,
      q: 'مقایسه B-Tree و LSM-Tree در خواندن، Range Query و نوشتن‌های تصادفی در مقابل ترتیبی روی HDD و SSD چگونه است؟',
      a: `به عنوان یک قاعده کلی، <strong>LSM-Tree برای بارهای Write-Heavy</strong> و <strong>B-Tree برای خواندن سریع‌تر و قابل پیش‌بینی‌تر</strong> مناسب‌ترند.<br><br>
      <strong>۱. عملکرد خواندن (Read Performance):</strong>
      <ul>
        <li><strong>B-Tree:</strong> برای خواندن یک کلید کافی است از هر سطح درخت فقط ۱ صفحه بخوانیم؛ تاخیر بسیار پایدار است و Range Query روی ساختار مرتب آن سریع انجام می‌شود.</li>
        <li><strong>LSM-Tree:</strong> باید چندین SSTable در سطوح مختلف چک شوند. Bloom Filter به Point Query کمک زیادی می‌کند، اما <strong>در Range Query کارایی ندارد</strong> (نمی‌توان هش تک‌تک کلیدهای ممکن در یک بازه را حساب کرد) و موتور باید همه سگمنت‌ها را موازی اسکن و ترکیب کند.</li>
        <li><strong>تاخیر ناشی از Backpressure:</strong> در LSM، اگر نرخ نوشتن بالا باشد و Compaction عقب بیفتد، Memtable پر می‌شود و موتور (مثل RocksDB) ممکن است همه خواندن‌ها و نوشتن‌ها را موقتاً متوقف کند (Latency Spike).</li>
        <li>در خواندن موازی روی <strong>NVMe SSDهای مدرن (متصل به PCIe)</strong> هر دو موتور می‌توانند Throughput بالایی بدهند به شرطی که I/O موازی طراحی شده باشد.</li>
      </ul>
      <strong>۲. نوشتن ترتیبی (Sequential) در مقابل تصادفی (Random) روی SSD:</strong><br>
      در B-Tree نوشتن کلیدهای پراکنده باعث Random Write صفحات متعدد می‌شود؛ اما LSM-Tree فایل‌های بزرگ SSTable را یکجا و ترتیبی می‌نویسد. روی HDD تفاوت به دلیل حرکت مکانیکی هد دیسک عظیم است؛ اما <strong>حتی روی SSD هم Sequential Write سریع‌تر است!</strong><br>
      چرا؟ چون حافظه Flash در سطح <strong>Page (مثلاً ۴ KiB)</strong> خوانده و نوشته می‌شود، اما فقط در سطح <strong>Block (مثلاً ۵۱۲ KiB)</strong> پاک (Erase) می‌شود. در نوشتن تصادفی، یک بلاک ترکیبی از صفحات معتبر و باطل دارد و کنترلر SSD مجبور به <strong>Garbage Collection</strong> (جابه‌جایی صفحات معتبر قبل از پاک‌کردن بلاک) می‌شود که هم پهنای باند را می‌خورد و هم SSD را سریع‌تر فرسوده می‌کند.`
    },
    {
      id: 11,
      q: 'مقایسه B-Tree و LSM-Tree از نظر Write Amplification، مصرف فضای دیسک، Snapshot و حذف قانونی داده‌ها چیست؟',
      a: `<strong>Write Amplification:</strong> نسبت کل بایت‌های نوشته‌شده روی دیسک به بایت‌های نوشته‌شده توسط اپلیکیشن (در یک لاگ بدون ایندکس). هر دو موتور این پدیده را دارند: B-Tree حداقل دو بار می‌نویسد (WAL + صفحه کامل حتی برای تغییر چند بایت، به علاوه Double-write / Full-page write برای مقابله با Torn Page). LSM-Tree هم در WAL، Flush و هر Compaction می‌نویسد (در مقادیر بزرگ می‌توان مثل WiscKey مقادیر را جدا ذخیره کرد). با این حال در بارهای معمول، <strong>LSM-Tree به دلیل عدم نیاز به بازنویسی صفحات کامل و فشرده‌سازی بهتر، Write Amplification کمتری دارد</strong> (البته بنچمارک باید آن‌قدر طولانی باشد تا Compaction شروع شود!).<br><br>
      <table>
        <tr><th>معیار مقایسه</th><th style="color:#fb923c;">B-Tree</th><th style="color:#4ade80;">LSM-Tree</th></tr>
        <tr><td>تکه‌تکه شدن (Fragmentation)</td><td>زیاد پس از حذف‌های متعدد — نیازمند فرآیندهای پس‌زمینه مثل <code>VACUUM</code> در PostgreSQL</td><td>بسیار کم — Compaction فایل‌ها را مرتب بازنویسی و فشرده می‌کند</td></tr>
        <tr><td>فضای دیسک</td><td>بیشتر (فضای خالی صفحات + عدم فشرده‌سازی یکپارچه)</td><td>کمتر (خصوصاً با Leveled Compaction؛ ولی Size-Tiered فضای موقت زیادی می‌خواهد)</td></tr>
        <tr><td>گرفتن Snapshot</td><td>دشوارتر به دلیل تغییر درجا صفحات (مگر مدل CoW)</td><td>بسیار آسان — کافی است Memtable فلاش شود و لیست فایل‌های Immutable فعلی ثبت شود</td></tr>
        <tr><td>حذف قطعی (Compliance / GDPR)</td><td>بازنویسی مستقیم صفحه و حذف مقدار</td><td>ممکن است داده حذف‌شده تا زمان رسیدن Tombstone به قدیمی‌ترین سطح روی دیسک بماند</td></tr>
      </table>`
    },
    {
      id: 12,
      q: 'شاخص‌های ثانویه (Secondary Indexes) و سه روش ذخیره مقدار در ایندکس (Clustered، Heap File و Covering Index) چه تفاوتی دارند؟',
      a: `شاخص کلید اصلی (Primary Key) یکتا است، اما در یک جدول ممکن است چندین <strong>Secondary Index</strong> (با <code>CREATE INDEX</code>) بسازیم که در آن‌ها یک کلید ایندکس‌شده به چندین سطر اشاره می‌کند.<br><br>
      <strong>دو روش ساخت Secondary Index روی موتور Key-Value:</strong>
      <ol>
        <li>نگهداری لیستی از شناسه‌های سطر (Postings List) به عنوان Value.</li>
        <li>یکتاسازی کلیدهای ایندکس با چسباندن شناسه سطر (Row ID) به انتهای هر کلید.</li>
      </ol>
      <strong>سه روش نگهداری داده‌های اصلی در ایندکس:</strong>
      <ul>
        <li><strong>Clustered Index:</strong> کل سطر/سند مستقیماً درون ساختار ایندکس ذخیره می‌شود (مثلاً Primary Key در InnoDB میس‌اس‌کیوال، یا یک Clustered Index در SQL Server). خواندن پس از یافتن کلید نیازی به Hop اضافه ندارد.</li>
        <li><strong>Heap File:</strong> ایندکس فقط ارجاع (Offset دیسک یا Primary Key) را نگه می‌دارد و خود سطرها در فضای نامرتبی به نام <strong>Heap File</strong> ذخیره می‌شوند (مانند PostgreSQL یا ایندکس‌های ثانویه InnoDB). اگر هنگام آپدیت، سایز سطر از جای قبلی بزرگ‌تر شود، سطر جابه‌جا شده و یا باید همه ایندکس‌ها آپدیت شوند یا یک <strong>Forwarding Pointer</strong> در محل قبل گذاشته شود.</li>
        <li><strong>Covering Index (Index with Included Columns):</strong> حد وسط دو حالت بالاست؛ برخی ستون‌های پرمصرف جدول علاوه بر Heap در خود ایندکس کپی می‌شوند تا کوئری فقط با خواندن ایندکس (بدون مراجعه به Heap/PK) پاسخ داده شود — با هزینه فضای بیشتر و نوشتن کندتر.</li>
      </ul>`
    },
    {
      id: 13,
      q: 'دیتابیس‌های درون‌حافظه‌ای (In-Memory Databases) چگونه دوام داده را حفظ می‌کنند و دلیل واقعی سرعت بالای آن‌ها چیست؟',
      a: `با ارزان‌تر شدن RAM، نگهداری کل دیتاست‌های کوچک/متوسط در حافظه (یا توزیع‌شده بین چند ماشین) رایج شده است. علاوه بر کش‌های موقت مثل Memcached، دیتابیس‌های In-Memory بادوام مانند <strong>VoltDB، SingleStore، Oracle TimesTen و RAMCloud</strong> (و با دوام ضعیف‌تر و غیرهم‌زمان مثل Redis و Couchbase) وجود دارند.<br><br>
      <strong>روش‌های تضمین دوام (Durability):</strong>
      <ul>
        <li>سخت‌افزار خاص مثل RAM با باتری پشتیبان (Battery-backed RAM)</li>
        <li>نوشتن لاگ تغییرات Append-Only یا Snapshotهای دوره‌ای روی دیسک (برای بازیابی پس از ری‌استارت، در حالی که تمام خواندن‌ها از RAM انجام می‌شود)</li>
        <li>تکرار وضعیت حافظه (Replication) به ماشین‌های دیگر</li>
      </ul>
      <strong>نکته غیرشهودی درباره سرعت:</strong><br>
      برتری سرعت دیتابیس‌های In-Memory <strong>به خاطر نخواندن از دیسک نیست!</strong> یک دیتابیس دیسکی (مثل Postgres) هم اگر RAM کافی داشته باشد، سیستم‌عامل بلاک‌های پرمصرف دیسک را در Page Cache نگه می‌دارد و اصلاً از دیسک نمی‌خواند. دلیل واقعی سرعت بسیار بالاتر In-Memoryها این است که <strong>از سربار کدگذاری (Encoding) ساختارهای درون‌حافظه‌ای به فرمت مناسب دیسک</strong> رها می‌شوند. همچنین امکان پیاده‌سازی ساختارهای ساده مثل Priority Queue و Set در Redis را فراهم می‌کنند.`
    },
    {
      id: 14,
      q: 'معماری Cloud Data Warehouses چیست و انبارهای داده متن‌باز مدرن به چه ۴ لایه مجزا تفکیک شده‌اند؟',
      a: `هرچند هم OLTP و هم Data Warehouse رابط SQL دارند، اما درونشان کاملاً متفاوت است (حتی سیستم‌های HTAP مثل SQL Server، SAP HANA و SingleStore در باطن دو موتور ذخیره‌سازی و پردازش مجزا زیر یک لایه SQL واحد دارند).<br><br>
      انبارهای داده ابری مدرن مانند <strong>Snowflake، BigQuery و Redshift</strong> بخش پردازش کوئری (Compute) را از لایه ذخیره‌سازی روی Object Storage (مثل S3) جدا کرده‌اند تا هر کدام مستقل و کشسان (Elastic) مقیاس‌پذیر شوند. به موازات آن، سیستم‌های متن‌باز یکپارچه مثل Apache Hive به ۴ لایه مجزا و ترکیب‌پذیر شکسته شده‌اند:
      <ol>
        <li><strong>Query Engine (موتور پرس‌وجو):</strong> مثل Trino، Presto و Apache DataFusion که SQL را پارس، بهینه‌سازی و به صورت توزیع‌شده (یا روی Spark/Flink) اجرا می‌کنند.</li>
        <li><strong>Storage Format (فرمت ذخیره‌سازی):</strong> نحوه تبدیل سطرها به بایت‌های فایل (معمولاً ستونی) روی Object Storage؛ مانند Parquet، ORC، Lance و Nimble.</li>
        <li><strong>Table Format (فرمت جدول):</strong> از آنجا که فایل‌های Parquet تغییرناپذیرند، لایه‌ای مانند <strong>Apache Iceberg</strong> یا <strong>Databricks Delta</strong> مشخص می‌کند کدام فایل‌ها یک جدول و شِمای آن را می‌سازند و قابلیت‌هایی مثل <strong>Time Travel</strong> (کوئری روی وضعیت گذشته جدول)، Garbage Collection و تراکنش‌ها را فراهم می‌کنند.</li>
        <li><strong>Data Catalog (کاتالوگ داده):</strong> سرویس مستقلی با REST API (مانند Polaris، Unity Catalog یا Iceberg Catalog) که لیست جداول دیتابیس، ساخت/تغییرنام/حذف آن‌ها و متادیتا را برای Discovery و Governance نگه می‌دارد.</li>
      </ol>`
    },
    {
      id: 15,
      q: 'ذخیره‌سازی ستونی (Column-Oriented Storage) چیست، چگونه با داده‌های تودرتو کار می‌کند و چه فرقی با Wide-Column دارد؟',
      a: `جداول Fact در Data Warehouseها اغلب بیش از ۱۰۰ ستون و تریلیون‌ها سطر دارند، اما یک کوئری تحلیلی معمولاً فقط به ۳ تا ۵ ستون نیاز دارد (<code>SELECT *</code> تقریباً هیچ‌گاه استفاده نمی‌شود).<br><br>
      <strong>مشکل Row-Oriented در OLAP:</strong> حتی با وجود ایندکس، موتور سطری مجبور است کل سطر شامل هر ۱۰۰+ ستون را از دیسک به حافظه بخواند، پارس کند و سپس ستون‌های اضافی را دور بریزد.<br><br>
      <strong>ایده Column-Oriented Storage:</strong><br>
      به جای ذخیره مقادیر یک سطر در کنار هم، <strong>همه مقادیر هر ستون</strong> در کنار هم ذخیره می‌شوند. بنابراین کوئری فقط ستون‌های مورد نیاز خود را می‌خواند و پارس می‌کند. برای بازسازی یک سطر، کافی است عنصر <em>k</em>ام از هر ستون کنار هم قرار گیرد (پس ترتیب سطرها در همه ستون‌ها یکسان است). در عمل، جداول به بلاک‌ها/چانک‌های چند هزار یا چند میلیون سطری (معمولاً بر اساس بازه زمانی) شکسته می‌شوند تا فقط بلاک‌های تاریخ مرتبط خوانده شوند.<br><br>
      <strong>پشتیبانی از سندهای تودرتو:</strong> فرمت‌هایی مثل <strong>Apache Parquet</strong> (بر اساس Google Dremel) با تکنیک <strong>Shredding / Striping</strong> داده‌های تودرتوی JSON/Document را هم ستونی ذخیره می‌کنند. ابزارهای شاخص ستونی شامل DuckDB، Snowflake، Pinot، Druid، Arrow و TimescaleDB هستند.<br><br>
      <div style="opacity:0.9;">⚠️ <strong>اشتباه رایج:</strong> پایگاه‌های داده <strong>Wide-Column / Column-Family</strong> (مانند Bigtable، HBase و Accumulo) علی‌رغم نامشان، <strong>سطری (Row-Oriented)</strong> هستند و تمام ستون‌های یک سطر را کنار هم نگه می‌دارند!</div>`
    },
    {
      id: 16,
      q: 'فشرده‌سازی ستونی (Bitmap Encoding و Run-Length Encoding) و ترتیب مرتب‌سازی (Sort Order) در Column Store چگونه کار می‌کنند؟',
      a: `چون مقادیر یک ستون هم‌نوع‌اند و اغلب تکرار زیادی دارند، Column Storeها به طرز شگفت‌انگیزی قابل فشرده‌سازی هستند:<br><br>
      <strong>۱. Bitmap Encoding و Run-Length Encoding (RLE):</strong><br>
      اگر تعداد مقادیر متمایز (Cardinality) یک ستون نسبت به تعداد سطرها کم باشد (مثلاً ۱۰۰,۰۰۰ محصول در میلیاردها تراکنش)، به ازای هر مقدار متمایز یک <strong>Bitmap</strong> ساخته می‌شود که در آن برای سطرهای دارای آن مقدار بیت <code>1</code> و برای بقیه <code>0</code> است. چون Bitmapها پر از صفرند (Sparse)، با <strong>Run-Length Encoding</strong> (شمارش تعداد صفرها و یک‌های متوالی) یا <strong>Roaring Bitmaps</strong> به شدت فشرده می‌شوند.<br><br>
      <strong>اجرای کوئری مستقیم روی Bitmap:</strong><br>
      <ul>
        <li>شرط <code>WHERE product_sk IN (31, 68, 69)</code> با <strong>Bitwise OR</strong> بین سه بیت‌مپ پاسخ داده می‌شود.</li>
        <li>شرط <code>WHERE product_sk = 30 AND store_sk = 3</code> با <strong>Bitwise AND</strong> روی بیت‌مپ دو ستون (چون اندیس سطرها یکسان است) بسیار سریع محاسبه می‌شود.</li>
      </ul>
      <strong>۲. ترتیب مرتب‌سازی (Sort Order):</strong><br>
      نمی‌توان هر ستون را جداگانه مرتب کرد (وگرنه ارتباط سطرها گم می‌شود)، اما می‌توان کل سطرها را بر اساس کلیدهای مرتب‌سازی مثلاً <code>(date_key, product_sk)</code> مرتب کرد. این کار هم محدوده اسکن کوئری‌های زمانی را کوچک می‌کند و هم باعث می‌شود در <strong>ستون مرتب‌سازی اول</strong> مقادیر تکراری طولانی ایجاد شود و RLE آن را تا چند کیلوبایت فشرده کند (این اثر در کلیدهای دوم و سوم کمتر می‌شود).`
    },
    {
      id: 17,
      q: 'نوشتن و به‌روزرسانی داده‌ها در Column-Oriented Storage چگونه انجام می‌شود؟',
      a: `در سیستم‌های تحلیلی، نوشتن معمولاً به صورت Bulk Import (از طریق ETL) است. درج یک سطر منفرد در میانه یک جدول ستونی مرتب و فشرده غیرعملی است، چون مجبور می‌شوید تمام فایل‌های ستونی فشرده‌شده را از آن نقطه به بعد بازنویسی کنید.<br><br>
      <strong>راه‌حل استاندارد (رویکرد LSM-Style در Snowflake، Vertica، Pinot، Druid):</strong>
      <ol>
        <li>همه نوشتن‌های جدید (Insert/Update/Delete) ابتدا وارد یک انبار <strong>سطری و مرتب درون حافظه</strong> (In-Memory Sorted Row Store) می‌شوند.</li>
        <li>وقتی نوشتن‌های کافی جمع شدند، به صورت دسته‌ای (Batch) با فایل‌های ستونی موجود روی دیسک/Object Storage ادغام شده و فایل‌های Immutable جدیدی یکجا تولید می‌شوند.</li>
        <li>هنگام اجرای کوئری، موتور پرس‌وجو همزمان داده‌های ستونی روی دیسک و نوشتن‌های اخیر در حافظه را می‌خواند و ترکیب می‌کند تا تحلیل‌گر بلافاصله آخرین تغییرات را ببیند.</li>
      </ol>`
    },
    {
      id: 18,
      q: 'تفاوت دو رویکرد Query Compilation (JIT) و Vectorized Processing در اجرای سریع کوئری‌های تحلیلی چیست؟',
      a: `در اسکن میلیون‌ها سطر، نه فقط I/O دیسک بلکه <strong>زمان CPU</strong> برای اجرای عملگرهای کوئری حیاتی است. اجرای ساده به سبک Interpreter (چک‌کردن ساختار کوئری در هر سطر) بیش از حد کند است. دو جایگزین مدرن برای بهره‌برداری از معماری CPUهای امروزی شکل گرفته‌اند:<br><br>
      <ul>
        <li><strong>Query Compilation (کامپایل JIT):</strong> موتور کوئری مستقیماً برای همان کوئری SQL کد تولید کرده و آن را (اغلب با کامپایلری مثل <strong>LLVM</strong>) به کد ماشین بومی کامپایل و اجرا می‌کند (شبیه JIT در JVM). کد تولیدشده سطر به سطر بدون سربار فراخوانی تابع اضافی روی داده‌های ستونی در حافظه حرکت می‌کند.</li>
        <li><strong>Vectorized Processing (پردازش برداری):</strong> کوئری همچنان تفسیر می‌شود، اما به جای سطر به سطر، روی <strong>دسته‌های بزرگ از مقادیر یک ستون (Batch)</strong> عمل می‌کند. عملگرهای ازپیش‌ساخته مثلاً ستون <code>product_sk</code> را گرفته و یک Bitmap خروجی برمی‌گردانند که با Bitmap ستون دیگر Bitwise AND می‌شود.</li>
      </ul>
      <strong>چرا هر دو با سخت‌افزار مدرن CPU فوق‌العاده سریع‌اند؟</strong>
      <ol>
        <li>دسترسی ترتیبی به حافظه برای کاهش Cache Miss</li>
        <li>حلقه‌های تنگ و ساده (Tight Inner Loops) بدون پرش و شاخه اضافی جهت جلوگیری از Branch Misprediction و پر نگه داشتن Pipeline پردازنده</li>
        <li>استفاده از چندنخی (Multithreading) و دستورات <strong>SIMD</strong> (پردازش یک دستور روی چندین داده هم‌زمان)</li>
        <li>کار مستقیم روی داده‌های فشرده بدون نیاز به رمزگشایی کامل در حافظه</li>
      </ol>`
    },
    {
      id: 19,
      q: 'نماهای مادی‌شده (Materialized Views) و مکعب‌های داده (Data Cubes / OLAP Cubes) چه مزایا و محدودیت‌هایی دارند؟',
      a: `برخلاف Virtual View که فقط یک میان‌بر برای بازنویسی کوئری است، <strong>Materialized View</strong> یک کپی فیزیکی واقعی از نتیجه کوئری است که روی دیسک ذخیره می‌شود و با تغییر داده‌های پایه باید به‌روزرسانی شود (ابزارهایی مثل <em>Materialize</em> در نگهداری خودکار آن تخصص دارند). این کار هزینه Write را بالا می‌برد اما کوئری‌های تکراری را به شدت سریع می‌کند.<br><br>
      <strong>مکعب داده (Data Cube / OLAP Cube):</strong><br>
      نوعی Materialized Aggregate است که شبکه‌ای از تجمیع‌ها (مانند <code>SUM</code> یا <code>COUNT</code>) را از پیش به تفکیک ابعاد مختلف (مثلاً تاریخ، محصول، فروشگاه، مشتری، پروموشن) محاسبه و کش می‌کند.<br>
      <ul>
        <li><strong>مزیت:</strong> کوئری‌هایی مثل «مجموع فروش هر فروشگاه در دیروز» در کسری از ثانیه و بدون اسکن میلیون‌ها سطر با خواندن جمع متناظر در همان بُعد پاسخ داده می‌شوند.</li>
        <li><strong>محدودیت بزرگ (عدم انعطاف‌پذیری):</strong> اگر سؤالی بپرسید که بُعدش در مکعب پیش‌بینی نشده باشد — مثلاً «چند درصد فروش مربوط به کالاهای بالای ۱۰۰ دلار است؟» در حالی که قیمت جزو ابعاد نیست — مکعب هیچ کمکی نمی‌کند. به همین دلیل انبارهای داده مدرن داده‌های خام ستونی را نگه می‌دارند و از مکعب فقط برای شتاب‌دهی کوئری‌های خاص استفاده می‌کنند.</li>
      </ul>`
    },
    {
      id: 20,
      q: 'شاخص‌های چندبعدی (Multidimensional)، جستجوی تمام‌متن (Full-Text) و شاخص‌های برداری (Vector Embeddings) چگونه کار می‌کنند؟',
      a: `ایندکس‌های B-Tree و LSM فقط روی یک کلید مرتب کار می‌کنند. حتی یک <strong>Concatenated Index</strong> روی <code>(lastname, firstname)</code> فقط برای جستجوی فامیلی یا ترکیب فامیلی+اسم کارآمد است و در کوئری‌های بازه‌ای هم‌زمان روی دو بُعد — مثل یافتن رستوران‌های داخل یک مستطیل نقشه با <code>latitude</code> و <code>longitude</code> — ناتوان است.<br><br>
      <strong>۱. شاخص‌های چندبعدی (Geospatial & Multi-attribute):</strong>
      <ul>
        <li>تبدیل موقعیت دوبعدی به یک عدد با <strong>Space-Filling Curve</strong> و استفاده از B-Tree معمولی</li>
        <li>ساختارهای فضایی تخصصی مثل <strong>R-Trees</strong> (در PostGIS با GiST)، <strong>Bkd-Trees</strong>، یا شبکه‌های چندضلعی مثل <strong>H3</strong> (شش‌ضلعی‌های Uber)</li>
      </ul>
      <strong>۲. جستجوی تمام‌متن (Full-Text Search):</strong><br>
      هر کلمه (Term) یک بُعد است. موتورهایی مثل <strong>Lucene</strong> (در Elasticsearch/Solr) از <strong>Inverted Index</strong> استفاده می‌کنند: نگاشت هر کلمه به لیست شناسه‌های اسناد حاوی آن کلمه (<strong>Postings List</strong> یا Bitmapهای Sparse که با Bitwise AND ترکیب می‌شوند). Lucene این ساختارها را مشابه سگمنت‌های SSTable نگهداری و ادغام می‌کند؛ همچنین از <strong>n-gram/Trigram</strong> برای Regex و از <strong>Levenshtein Automaton</strong> برای تحمل غلط املایی (Edit Distance) استفاده می‌کند (و GIN در Postgres نیز از Postings List بهره می‌برد).<br><br>
      <strong>۳. شاخص‌های برداری (Vector Embeddings برای Semantic Search و RAG):</strong><br>
      مدل‌های Embedding (مثل Word2Vec، BERT، GPT و مدل‌های چندوجهی) اسناد و پرس‌وجوهای کاربر را به بردارهایی از اعداد اعشاری در فضای چندصد/چندهزاربعدی نگاشت می‌کنند تا اسناد هم‌معنا (حتی با کلمات متفاوت) از نظر <strong>Cosine Similarity</strong> یا <strong>Euclidean Distance</strong> به هم نزدیک باشند. (این «بردار» با Vectorized Processing متفاوت است!). از آنجا که R-Tree در ابعاد بالا کارایی ندارد، سه نوع Vector Index (مثلاً در Faiss و <code>pgvector</code>) به کار می‌رود:
      <ul>
        <li><strong>Flat Index:</strong> مقایسه دقیق تک‌تک بردارها (دقیق اما کند).</li>
        <li><strong>IVF (Inverted File):</strong> خوشه‌بندی فضا به Centroidها و جستجوی تقریبی در تعداد مشخصی خوشه (<code>probes</code>).</li>
        <li><strong>HNSW (Hierarchical Navigable Small World):</strong> گراف چندلایه از نزدیکی بردارها (شروع از لایه بالایی خلوت و پایین‌آمدن به لایه‌های متراکم‌تر)؛ بسیار سریع و تقریبی.</li>
      </ul>`
    }
  ],
  interview: [
    {
      category: 'sd',
      difficulty: 'hard',
      q: 'برای طراحی یک سیستم دریافت لاگ و تله‌متری با نرخ نوشتن بسیار بالا (Write-Heavy) و نیاز به نگهداری ارزان، B-Tree انتخاب می‌کنید یا LSM-Tree؟ کدام Compaction مناسب‌تر است؟',
      a: `<strong>انتخاب موتور: LSM-Tree (مانند RocksDB، ScyllaDB یا Cassandra)</strong><br>
      <strong>استدلال:</strong>
      <ul>
        <li><strong>Sequential Writes:</strong> نوشتن‌های متوالی به Memtable و Flush در قالب فایل‌های SSTable، روی دیسک/SSD بسیار سریع‌تر از Random Write صفحات پراکنده B-Tree است.</li>
        <li><strong>Write Amplification و فشرده‌سازی کمتر:</strong> SSTableها صفحات نیمه‌پر ندارند و بلاک‌هایشان فشرده می‌شود، بنابراین فضای دیسک کمتری اشغال کرده و SSD را دیرتر فرسوده می‌کنند.</li>
        <li><strong>استراتژی Compaction:</strong> برای بار Write-Heavy و داده‌های سری زمانی/لاگ، <strong>Size-Tiered Compaction</strong> (یا Time-Window Compaction) نوشتن را حداکثر می‌کند چون از ادغام‌های مکرر و خرد در سطوح پایین جلوگیری می‌نماید (البته باید فضای دیسک موقت کافی برای ادغام فایل‌های بزرگ را پیش‌بینی کرد).</li>
      </ul>
      <div class="tip">💡 همیشه اشاره کنید که در LSM-Tree بهینه‌سازی Write به قیمت خواندن چند سگمنت و احتمال تاخیر ناشی از Compaction تمام می‌شود.</div>`
    },
    {
      category: 'cp',
      difficulty: 'medium',
      q: 'SSDها مثل هاردهای مکانیکی هد متحرک ندارند؛ پس چرا همچنان نوشتن ترتیبی (Sequential Write) در SSD سریع‌تر از نوشتن تصادفی (Random Write) است؟',
      a: `روی هارد دیسک (HDD)، کندی Random Write ناشی از حرکت مکانیکی هد و انتظار چرخش پلاتر است. در SSD این مشکل مکانیکی وجود ندارد، اما محدودیت فیزیکی حافظه Flash مطرح است:<br><br>
      <ul>
        <li><strong>عدم تقارن خواندن/نوشتن با پاک‌کردن:</strong> SSD می‌تواند یک <strong>Page (معمولاً ۴ KiB)</strong> را بخواند یا بنویسد، اما پاک‌کردن (Erase) فقط در سطح یک <strong>Block بزرگ‌تر (معمولاً ۵۱۲ KiB)</strong> ممکن است.</li>
        <li><strong>Garbage Collection در SSD:</strong> در نوشتن تصادفی، یک بلاک ۵۱۲ کیلوبایتی ترکیبی از صفحات معتبر و صفحات منقضی‌شده است. قبل از اینکه کنترلر بتواند بلاک را پاک کند و جای جدید بسازد، باید صفحات معتبر آن را به بلاک دیگری کپی کند.</li>
        <li><strong>نتیجه:</strong> این Garbage Collection داخلی هم پهنای باند نوشتن اپلیکیشن را مصرف می‌کند و هم به دلیل نوشتن‌های اضافی باعث فرسودگی سریع‌تر سلول‌های Flash می‌شود؛ در حالی که در نوشتن ترتیبی، کل بلاک متعلق به یک فایل است و یکجا پاک می‌شود.</li>
      </ul>
      <div class="tip">💡 کلیدواژه طلایی مصاحبه: «4 KiB Page Write vs 512 KiB Block Erase & Internal SSD Garbage Collection».</div>`
    },
    {
      category: 'sc',
      difficulty: 'hard',
      q: 'سرویس مبتنی بر RocksDB شما در پیک ترافیک دچار جهش ناگهانی تاخیر (Latency Spikes) و توقف کامل درخواست‌ها برای چند ثانیه می‌شود. علت و راهکار چیست؟',
      a: `<strong>ریشه مشکل (Write Stalls / Memtable Backpressure):</strong><br>
      در موتورهای LSM-Tree مثل RocksDB، وقتی نرخ نوشتن بالا می‌رود و فرآیند <strong>Compaction</strong> در پس‌زمینه نمی‌تواند هم‌گام با سرعت Flush شدن Memtableها پیش برود، تعداد فایل‌های SSTable در سطح L0 و بافرهای Memtable پر می‌شوند.<br>
      برای جلوگیری از تمام شدن RAM یا افت بیش از حد سرعت خواندن، موتور مکانیزم <strong>Backpressure</strong> را فعال کرده و نوشتن‌ها (و گاهی خواندن‌ها) را متوقف می‌کند تا Flush و Compaction به جریان برسند.<br><br>
      <strong>راهکارهای مهندسی:</strong>
      <ul>
        <li><strong>تنظیم I/O و تردهای Compaction:</strong> افزایش تردهای پس‌زمینه Compaction و استفاده از دیسک‌های NVMe سریع‌تر (PCIe) با محدودیت نرخ مناسب (Rate Limiting) تا Compaction خواندن‌های زنده را خفه نکند.</li>
        <li><strong>جداسازی مقادیر بزرگ (BlobDB / WiscKey):</strong> اگر Valueها بزرگ‌اند، آن‌ها را از کلیدها جدا نگه دارید تا هنگام Compaction جابه‌جا نشوند.</li>
        <li><strong>Rate Limiting در لایه اپلیکیشن / Load Shedding:</strong> جلوگیری از هجوم ناگهانی نوشتن فراتر از ظرفیت پایدار دیسک.</li>
      </ul>
      <div class="tip">💡 همیشه بنچمارک‌های LSM-Tree را طولانی اجرا کنید؛ در دیتابیس خالی هیچ Compactionای وجود ندارد و اعداد اولیه گمراه‌کننده‌اند!</div>`
    },
    {
      category: 'cp',
      difficulty: 'medium',
      q: 'تفاوت Clustered Index (در MySQL InnoDB) و Heap File (در PostgreSQL) چیست و Covering Index چه زمانی به کار می‌آید؟',
      a: `<strong>Clustered Index (InnoDB):</strong><br>
      کل داده‌های سطر مستقیماً در برگ‌های B-Tree کلید اصلی (Primary Key) ذخیره می‌شوند. پس واکشی سطر با PK فقط یک پیمایش درخت است. اما هر Secondary Index به جای آدرس فیزیکی، <strong>مقدار Primary Key</strong> را نگه می‌دارد؛ یعنی کوئری با ایندکس ثانویه نیاز به ۲ جستجوی B-Tree دارد (Double Lookup).<br><br>
      <strong>Heap File (PostgreSQL):</strong><br>
      خود سطرها بدون ترتیب خاص در فایل‌های Heap ذخیره می‌شوند و هم ایندکس PK و هم ایندکس‌های ثانویه مستقیماً به موقعیت سطر در Heap (Tuple ID / Page Offset) اشاره می‌کنند. اگر آپدیت حجم سطر را زیاد کند و سطر جابه‌جا شود، یا ایندکس‌ها باید آپدیت شوند یا یک Forwarding Pointer باقی می‌ماند.<br><br>
      <strong>Covering Index (Index with Included Columns):</strong><br>
      برای کوئری‌های پرتکراری که فقط ۲ یا ۳ ستون خاص را می‌خواهند، آن ستون‌ها را با دستور <code>INCLUDE</code> درون برگ‌های Secondary Index ذخیره می‌کنیم تا کوئری بدون مراجعه به Heap یا Clustered Index (Index-Only Scan) پاسخ داده شود.
      <div class="tip">💡 هر ستون اضافی در Covering Index یعنی مصرف فضای بیشتر و کندتر شدن INSERT/UPDATEها.</div>`
    },
    {
      category: 'cp',
      difficulty: 'medium',
      q: 'اگر یک دیتابیس دیسکی مثل PostgreSQL آن‌قدر RAM داشته باشد که کل دیتابیس در Page Cache سیستم‌عامل جا بگیرد، چرا یک دیتابیس In-Memory مثل VoltDB یا Redis هنوز سریع‌تر است؟',
      a: `<strong>باور غلط رایج:</strong> «دیتابیس‌های In-Memory سریع‌ترند چون از دیسک نمی‌خوانند.»<br>
      وقتی دیتاست در RAM جا می‌شود، سیستم‌عامل تمام صفحات دیسک دیتابیس‌های دیسکی را نیز در <strong>OS Page Cache</strong> نگه می‌دارد و عملاً هیچ Disk Read رخ نمی‌دهد!<br><br>
      <strong>دلیل واقعی برتری سرعت In-Memory Databases:</strong>
      <ol>
        <li><strong>حذف سربار فرمت دیسک (Disk Serialization Overhead):</strong> دیتابیس‌های دیسکی مجبورند داده‌ها را در ساختار صفحات باینری ۴-۱۶ KiB کدگذاری کنند، از بافر پول و قفل‌های صفحه بگذرند و برای هر رکورد به فرمت قابل ذخیره‌سازی دیسک تبدیل انجام دهند — حتی وقتی داده در RAM است.</li>
        <li><strong>ساختارهای داده مستقیم در حافظه:</strong> دیتابیس‌های In-Memory داده‌ها را مستقیماً به شکل اشاره‌گرها و ساختارهای بومی RAM (مثل Skip List، Hash Table یا Priority Queue در Redis) مدیریت می‌کنند و دیسک را فقط به عنوان یک لاگ Append-Only (برای Durability) می‌بینند.</li>
      </ol>
      <div class="tip">💡 نقل‌قول کلیدی از مقاله «OLTP Through the Looking Glass»: بخش بزرگی از CPU در RDBMSهای سنتی صرف مدیریت بافر پول، قفل‌ها و ساختار صفحه دیسک می‌شود، نه منطق کوئری!</div>`
    },
    {
      category: 'sd',
      difficulty: 'hard',
      q: 'معماری یک سیستم تحلیلی مدرن (Data Lakehouse) برای پتابایت‌ها داده با قابلیت Time Travel و مقیاس‌پذیری مستقل Compute و Storage چگونه طراحی می‌شود؟',
      a: `به جای خرید یک سرور غول‌پیکر یکپارچه، از معماری ۴ لایه تفکیک‌شده (Composable Data System) استفاده می‌کنیم:<br><br>
      <ul>
        <li><strong>لایه ذخیره‌سازی (Object Storage + Storage Format):</strong> فایل‌ها در <strong>S3 / GCS</strong> با فرمت ستونی فشرده مثل <strong>Apache Parquet</strong> (یا ORC/Lance) ذخیره می‌شوند تا کوئری فقط ستون‌های مورد نیاز و بلاک‌های بازه زمانی مرتبط را بخواند.</li>
        <li><strong>لایه Table Format:</strong> استفاده از <strong>Apache Iceberg</strong> یا <strong>Delta Lake</strong> برای ردیابی نسخه‌های فایل‌های تغییرناپذیر Parquet. این لایه تراکنش‌های ACID، Schema Evolution، Garbage Collection و <strong>Time Travel</strong> (کوئری زدن روی وضعیت دیروز یا هفته قبل جدول) را ممکن می‌سازد.</li>
        <li><strong>لایه Data Catalog:</strong> یک سرویس مرکزی با REST API (مثل Polaris یا Unity Catalog) برای مدیریت متادیتای جداول، دسترسی‌ها و Governance.</li>
        <li><strong>لایه Query Engine (Compute):</strong> کلاسترهای Stateless و کشسان مانند <strong>Trino</strong> یا <strong>Spark</strong> که جدا از فضای ذخیره‌سازی بر اساس بار لحظه‌ای Scale Up/Down می‌شوند و از اجرای برداری (Vectorized) یا JIT استفاده می‌کنند.</li>
      </ul>
      <div class="tip">💡 جداسازی Compute و Storage روی Object Storage اجازه می‌دهد صدها نود پردازشی موازی روی یک دیتاست بدون جابه‌جایی فیزیکی فایل‌ها کار کنند.</div>`
    },
    {
      category: 'cp',
      difficulty: 'easy',
      q: 'تفاوت Column-Oriented Storage (مثل Parquet و DuckDB) با پایگاه‌داده‌های Wide-Column (مثل Cassandra و HBase) چیست؟',
      a: `این دو مفهوم به خاطر شباهت نامی بسیار با هم اشتباه گرفته می‌شوند، اما معماری فیزیکی کاملاً متضادی دارند:<br><br>
      <ul>
        <li><strong>Column-Oriented Storage (OLAP):</strong> مقادیر یک ستون از میلیون‌ها سطر متوالی، کنار هم در یک فایل/بلاک ذخیره و فشرده می‌شوند (با Bitmap/RLE). هدف آن خواندن تنها چند ستون از میلیون‌ها سطر برای تجمیع‌های تحلیلی است.</li>
        <li><strong>Wide-Column / Column-Family (OLTP مثل Bigtable، HBase، Cassandra):</strong> از نظر ذخیره‌سازی فیزیکی در واقع <strong>Row-Oriented (سطرمحور)</strong> هستند! تمام ستون‌های مربوط به یک کلید سطر (Row Key) در کنار هم داخل SSTable ذخیره می‌شوند و فقط مدل منطقی آن‌ها اجازه می‌دهد هر سطر هزاران ستون دلخواه و متفاوت از سطر دیگر داشته باشد.</li>
      </ul>
      <div class="tip">💡 یادآوری سریع: Bigtable/HBase = مدل سطری با شِمای منعطف ستون‌ها؛ Parquet/ClickHouse/DuckDB = چیدمان فیزیکی ستونی برای OLAP.</div>`
    },
    {
      category: 'sc',
      difficulty: 'medium',
      q: 'در یک اپلیکیشن پیدا کردن رستوران‌های اطراف روی نقشه، کوئری بازه‌ای روی Latitude و Longitude بسیار کند است با اینکه ایندکس ترکیبی (lat, lon) ساخته‌اید. چرا و چه راه‌حلی دارد؟',
      a: `<strong>چرا Concatenated Index <code>(lat, lon)</code> شکست می‌خورد؟</strong><br>
      ایندکس ترکیبی B-Tree داده‌ها را ابتدا بر اساس <code>lat</code> مرتب می‌کند و سپس در عرض‌های جغرافیایی مساوی بر اساس <code>lon</code>. بنابراین وقتی کوئری <code>lat BETWEEN a AND b AND lon BETWEEN c AND d</code> را می‌زنید، ایندکس می‌تواند تمام رستوران‌های بین دو عرض جغرافیایی <code>a</code> و <code>b</code> را در کل کره زمین (از شرق تا غرب) پیدا کند و بعد مجبور است آن‌ها را یکی‌یکی بر اساس <code>lon</code> فیلتر کند (یا برعکس). نمی‌تواند هم‌زمان روی هر دو بُعد محدودسازی کند.<br><br>
      <strong>راه‌حل‌های مهندسی:</strong>
      <ul>
        <li><strong>ایندکس فضایی تخصصی (R-Tree / Bkd-Tree):</strong> استفاده از افزونه <strong>PostGIS</strong> در PostgreSQL که بر پایه GiST یک R-Tree می‌سازد و نقاط نزدیک هم را در یک زیردرخت گروه‌بندی می‌کند.</li>
        <li><strong>Space-Filling Curves (مانند Z-order یا Hilbert) و شبکه‌ها (Uber H3):</strong> نگاشت مختصات دوبعدی به یک عدد تک‌بعدی یا شناسه سلول شش‌ضلعی تا بتوان روی یک B-Tree معمولی ایندکس کرد.</li>
      </ul>`
    },
    {
      category: 'cp',
      difficulty: 'medium',
      q: 'موتورهای تحلیلی مدرن چگونه مشکل سربار CPU در اسکن میلیاردها سطر را حل می‌کنند؟ (JIT Compilation در برابر Vectorized Processing)',
      a: `موتورهای سنتی از الگوی Volcano/Interpreter استفاده می‌کردند که در هر سطر چندین فراخوانی تابع مجازی و شاخه‌بندی دارد و CPU را تلف می‌کند. دو راه‌حل مدرن عبارتند از:<br><br>
      <strong>۱. Query Compilation (JIT):</strong> موتور به کمک کامپایلرهایی مثل <strong>LLVM</strong>، برای کوئری ورودی کد ماشین اختصاصی تولید می‌کند تا همه عملگرها بدون فراخوانی تابع اضافه در یک حلقه تنگ اجرا شوند.<br>
      <strong>۲. Vectorized Processing:</strong> کد موتور ازپیش‌کامپایل‌شده است، اما داده‌ها را به صورت <strong>Batch (بردارهایی از چند هزار مقدار ستونی یا Bitmap)</strong> پردازش می‌کند.<br><br>
      <strong>نقطه مشترک هر دو روش:</strong>
      <ul>
        <li>کاهش شدید <strong>Cache Miss</strong> با دسترسی ترتیبی به حافظه</li>
        <li>جلوگیری از <strong>Branch Misprediction</strong> در حلقه‌های ساده و فشرده</li>
        <li>بهره‌گیری از دستورات <strong>SIMD</strong> پردازنده و کار مستقیم روی داده‌های فشرده بدون Decompress کامل</li>
      </ul>`
    },
    {
      category: 'sc',
      difficulty: 'hard',
      q: 'برای بخش جستجوی معنایی یک سیستم RAG (با ۱۰ میلیون سند و بردارهای ۱۵۳۶ بعدی)، کدام Vector Index را انتخاب می‌کنید؟ Flat، IVF یا HNSW؟',
      a: `در ابعاد بالا (۱۵۳۶ بُعد)، R-Treeها به دلیل «نفرین ابعاد» (Curse of Dimensionality) کارایی خود را از دست می‌دهند و باید از شاخص‌های برداری (مثلاً در <code>pgvector</code> یا Faiss) استفاده کرد:<br><br>
      <ul>
        <li><strong>Flat Index:</strong> فاصله با هر ۱۰ میلیون بردار دقیق محاسبه می‌شود. دقت ۱۰۰٪ است اما تاخیر در مقیاس ۱۰ میلیون بسیار بالا می‌رود و برای تولید غیرقابل قبول است (مگر دیتاست خیلی کوچک چند ده هزارتایی).</li>
        <li><strong>IVF (Inverted File Index):</strong> فضا به خوشه‌هایی (Centroids) تقسیم می‌شود و هنگام جستجو فقط <code>probes</code> خوشه نزدیک بررسی می‌شوند. حافظه RAM کمتری نسبت به HNSW مصرف می‌کند، ساخت آن سریع است، و با تنظیم <code>probes</code> می‌توان بین دقت و سرعت توازن ایجاد کرد.</li>
        <li><strong>HNSW (Hierarchical Navigable Small World):</strong> یک گراف چندلایه از همسایگی بردارها می‌سازد. جستجو از لایه بالای خلوت شروع و به لایه‌های متراکم پایین می‌رود. <strong>بالاترین سرعت کوئری و دقت (Recall)</strong> را در بین روش‌های تقریبی دارد، اما <strong>مصرف RAM بالا</strong> و زمان ساخت کندتری دارد.</li>
      </ul>
      <strong>پیشنهاد عملی:</strong> اگر RAM کافی دارید، <strong>HNSW</strong> بهترین تاخیر (p99 پایین) و دقت را برای RAG می‌دهد؛ اگر محدودیت شدید حافظه دارید، <strong>IVF</strong> (اغلب همراه با کوانتیزه‌سازی) گزینه اقتصادی‌تر است.
      <div class="tip">💡 دقت کنید که هر دو روش IVF و HNSW جستجوی تقریبی (Approximate Nearest Neighbor - ANN) هستند، نه دقیق!</div>`
    },
    {
      category: 'sc',
      difficulty: 'medium',
      q: 'مشتری درخواست حذف کامل اطلاعات شخصی خود را تحت قانون GDPR ثبت کرده است؛ چرا در دیتابیس‌های LSM-Tree ممکن است داده فوراً از روی دیسک پاک نشود؟',
      a: `<strong>مکانیزم حذف در LSM-Tree:</strong><br>
      چون فایل‌های SSTable تغییرناپذیر (Immutable) هستند، دستور <code>DELETE</code> فایل قدیمی را ویرایش نمی‌کند؛ بلکه فقط یک رکورد نشانگر حذف به نام <strong>Tombstone</strong> در Memtable و WAL می‌نویسد.<br><br>
      <strong>مشکل انطباق قانونی (Compliance):</strong><br>
      رکورد واقعی کاربر هنوز درون SSTableهای سطوح قدیمی‌تر (مثلاً L3 یا L4) روی دیسک وجود دارد! تا زمانی که فرآیند Compaction آن سگمنت‌های قدیمی را با Tombstone ادغام نکند و به آخرین سطح نرساند، اطلاعات کاربر عملاً روی دیسک و حتی بک‌آپ‌های قدیمی باقی می‌ماند — و این در Leveled یا Size-Tiered Compaction ممکن است روزها یا هفته‌ها طول بکشد.<br><br>
      <strong>راهکارهای عملی:</strong>
      <ul>
        <li>اجرای زمان‌بندی‌شده Compaction اجباری (یا طراحی‌های تخصصی که Tombstoneها را سریع‌تر منتشر می‌کنند).</li>
        <li><strong>Crypto-shredding:</strong> رمزنگاری داده‌های حساس هر کاربر با کلید رمز اختصاصی آن کاربر و حذف کلید رمز هنگام درخواست پاک‌سازی، تا داده‌های باقیمانده روی SSTableها و اسنپ‌شات‌ها عملاً غیرقابل بازیابی شوند.</li>
      </ul>`
    },
    {
      category: 'cp',
      difficulty: 'easy',
      q: 'چرا Bloom Filter برای Point Query در LSM-Tree بسیار کارآمد است، اما در Range Query (مثلاً کلیدهای بین A تا Z) هیچ کمکی نمی‌کند؟',
      a: `<strong>نحوه کار Bloom Filter:</strong><br>
      Bloom Filter بر پایه <strong>Hash کلید کامل</strong> کار می‌کند. تابع هش ترتیب الفبایی یا عددی کلیدها را کاملاً به هم می‌ریزد؛ بنابراین کلیدهای <code>apple</code> و <code>apricot</code> اندیس‌های بیتی کاملاً بی‌ربطی تولید می‌کنند.<br><br>
      <ul>
        <li><strong>در Point Query (مثلاً <code>WHERE id = 42</code>):</strong> یک کلید دقیق داریم، هش آن را می‌گیریم و در کسری از میکروثانیه می‌فهمیم آیا در آن SSTable هست یا قطعاً نیست.</li>
        <li><strong>در Range Query (مثلاً <code>WHERE id BETWEEN 1000 AND 2000</code>):</strong> برای استفاده از Bloom Filter باید هش تک‌تک کلیدهای ممکن در آن بازه را حساب کنید — که برای رشته‌ها بی‌نهایت حالت دارد و برای اعداد غیرعملی است!</li>
      </ul>
      در نتیجه موتور LSM هنگام Range Query مجبور است Sparse Index تمام SSTableهای هم‌پوشان با بازه را بخواند و نتایجشان را با هم Merge کند (البته برخی سیستم‌ها برای بازه‌های پیشوندی از Prefix Bloom Filter استفاده می‌کنند).`
    }
  ]
});
