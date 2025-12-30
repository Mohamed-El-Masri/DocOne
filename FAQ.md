# ❓ الأسئلة الشائعة (FAQ) والنصائح المتقدمة

## 🔍 الأسئلة الشائعة

### عن المشروع

**س1: ما الفرق بين Scraper API والـ Backend API؟**

**ج:** 
- **Scraper API** (على Render): خدمة خارجية متخصصة في جلب البيانات من مواقع الطلبات (Talabat, Jahez...)
- **Backend API** (مشروعنا): يستقبل البيانات من Scraper، يعالجها، يخزنها، وينشرها عبر RabbitMQ

تشبيه: Scraper API هو "عامل التوصيل"، Backend API هو "المستودع والمعالج"

---

**س2: لماذا نستخدم Background Jobs وليس API Endpoints مباشرة؟**

**ج:**
- جلب الآراء عملية طويلة (قد تأخذ دقائق)
- لا نريد timeout على الـ HTTP Request
- Background Jobs تعمل بشكل مستقل ولا تحجز resources
- يمكن retry تلقائياً عند الفشل
- توزيع الحمل على فترات زمنية

---

**س3: ما الفائدة من RabbitMQ؟ لماذا لا نستدعي الأنظمة الأخرى مباشرة؟**

**ج:**
**بدون RabbitMQ:**
```csharp
// ❌ مشكلة: Tight Coupling
await _dashboardService.UpdateReviews(summary);
await _notificationService.SendAlert(summary);
await _analyticsService.ProcessData(summary);
// لو أي نظام فشل أو بطيء؟ مشكلة!
```

**مع RabbitMQ:**
```csharp
// ✅ حل: Loose Coupling
_eventPublisher.Publish(new ReviewSummaryMessage(summary));
// انتهى! الأنظمة الأخرى تستقبل في وقتها
```

**المميزات:**
- ✅ Decoupling: الأنظمة لا تعرف بعضها
- ✅ Reliability: الرسائل لا تضيع
- ✅ Scalability: يمكن إضافة أنظمة جديدة بسهولة
- ✅ Performance: Async processing
- ✅ Retry: إعادة محاولة تلقائية

---

**س4: لماذا CQRS؟ ما المشكلة في الطريقة التقليدية؟**

**ج:**
**التقليدية:**
```csharp
// ❌ Service واحد للقراءة والكتابة
public class ReviewService
{
    public List<Review> GetReviews() { }
    public void SaveReview(Review review) { }
    public void UpdateReview(Review review) { }
    // كل شيء مختلط
}
```

**CQRS:**
```csharp
// ✅ فصل واضح
// Query - قراءة فقط
public record GetReviewsQuery() : IRequest<List<Review>>;

// Command - كتابة فقط
public record SaveReviewCommand(Review review) : IRequest<bool>;
```

**المميزات:**
- ✅ Separation of Concerns
- ✅ يمكن optimize القراءة والكتابة بشكل منفصل
- ✅ Testing أسهل
- ✅ الكود أوضح وأسهل للفهم

---

### عن RabbitMQ

**س5: ما الفرق بين Exchange Types (Direct, Fanout, Topic)؟**

**ج:**

**Direct Exchange:**
```
Producer → Exchange → Queue1 (routing_key: "order.created")
                   → Queue2 (routing_key: "order.cancelled")
```
- رسالة تذهب لـ Queue واحد فقط
- Routing Key يطابق بالضبط

**Fanout Exchange:**
```
Producer → Exchange → Queue1 (كل الرسائل)
                   → Queue2 (كل الرسائل)
                   → Queue3 (كل الرسائل)
```
- Broadcast - كل الـ Queues تستقبل
- مفيد للإشعارات العامة

**Topic Exchange:**
```
Producer → Exchange → Queue1 (pattern: "review.*.created")
                   → Queue2 (pattern: "review.#")
```
- Pattern matching
- `*` = كلمة واحدة
- `#` = صفر أو أكثر من الكلمات

---

**س6: ماذا يحدث إذا توقف Consumer؟**

**ج:**
- الرسائل تبقى في Queue
- عند عودة Consumer، يستقبلها تلقائياً
- **شرط:** Queue يكون Durable (persistent)
- **شرط:** Manual Acknowledgment (لا Auto-Ack)

```csharp
// ✅ الطريقة الصحيحة
[CapDirectSubscribe("review.summary.published")]
public async Task Consume(ReviewSummaryMessage message)
{
    try
    {
        await ProcessMessage(message);
        // Acknowledgment تلقائي عند النجاح
    }
    catch
    {
        // الرسالة ترجع للـ Queue
        throw;
    }
}
```

---

**س7: كيف نتعامل مع Duplicate Messages؟**

**ج:**
**الحل 1: Idempotent Operations**
```csharp
public async Task Consume(ReviewSummaryMessage message)
{
    // تحقق قبل الإضافة
    var existing = await _repo.GetByIdAsync(message.LocationID);
    if (existing != null)
    {
        // تحديث بدل من إضافة
        existing.Rating = message.Rating;
        _repo.Update(existing);
    }
    else
    {
        _repo.Add(new Summary { ... });
    }
}
```

**الحل 2: Message Deduplication**
```csharp
private readonly ConcurrentDictionary<string, DateTime> _processedMessages = new();

public async Task Consume(ReviewSummaryMessage message)
{
    var messageId = $"{message.LocationID}_{message.MessageCreatedDate}";
    
    if (_processedMessages.ContainsKey(messageId))
    {
        _logger.LogWarning("Duplicate message detected: {MessageId}", messageId);
        return; // تجاهل
    }
    
    _processedMessages[messageId] = DateTime.UtcNow;
    await ProcessMessage(message);
    
    // تنظيف الرسائل القديمة
    CleanupOldMessages();
}
```

---

### عن Design Patterns

**س8: متى نستخدم Repository Pattern؟**

**ج:**
**استخدم Repository عندما:**
- ✅ تحتاج فصل Data Access عن Business Logic
- ✅ تحتاج تغيير Database مستقبلاً
- ✅ تحتاج Unit Testing سهل

**لا تستخدم Repository عندما:**
- ❌ المشروع بسيط جداً (< 5 entities)
- ❌ تستخدم EF Core بشكل مباشر ويكفي
- ❌ Over-engineering لمشروع صغير

---

**س9: متى نستخدم UnitOfWork؟**

**ج:**
**استخدم UnitOfWork عندما:**
```csharp
// ✅ عمليات متعددة يجب أن تحدث معاً
await _unitOfWork.BeginTransactionAsync();
try
{
    _reviewRepo.Add(review);
    await _unitOfWork.SaveChangesAsync();
    
    _summaryRepo.Update(summary);
    await _unitOfWork.SaveChangesAsync();
    
    await _unitOfWork.CommitTransactionAsync();
}
catch
{
    await _unitOfWork.RollbackTransactionAsync();
}
```

**لا تحتاج UnitOfWork عندما:**
```csharp
// ❌ عملية واحدة فقط
_reviewRepo.Add(review);
await _context.SaveChangesAsync(); // كافي
```

---

**س10: Orchestrator vs Command - متى نستخدم كل واحد؟**

**ج:**

**Orchestrator:**
```csharp
// ✅ ينسق عدة Commands/Queries
public class LaunchReviewScraperOrchestrator
{
    public async Task Handle(...)
    {
        // 1. جلب Locations
        var locations = await _mediator.Send(new GetLocationsQuery());
        
        // 2. لكل Location
        foreach (var location in locations)
        {
            // 3. إنشاء Background Job
            BackgroundJob.Enqueue(() => 
                ProcessLocation(location)
            );
        }
    }
}
```

**Command:**
```csharp
// ✅ عملية واحدة محددة
public class SaveReviewsCommand
{
    public async Task Handle(...)
    {
        _repo.AddRange(reviews);
        await _unitOfWork.SaveChangesAsync();
    }
}
```

---

## 💡 نصائح متقدمة

### نصيحة 1: استخدم Polly للـ Retry

```csharp
// Install: Polly
var retryPolicy = Policy
    .Handle<HttpRequestException>()
    .WaitAndRetryAsync(
        retryCount: 3,
        sleepDurationProvider: attempt => TimeSpan.FromSeconds(Math.Pow(2, attempt)),
        onRetry: (exception, timeSpan, retryCount, context) =>
        {
            _logger.LogWarning(
                "Retry {RetryCount} after {Delay}s due to {Exception}",
                retryCount, timeSpan.TotalSeconds, exception.Message
            );
        }
    );

var result = await retryPolicy.ExecuteAsync(async () =>
{
    return await _httpClient.GetAsync(url);
});
```

---

### نصيحة 2: استخدم Circuit Breaker

```csharp
var circuitBreakerPolicy = Policy
    .Handle<HttpRequestException>()
    .CircuitBreakerAsync(
        exceptionsAllowedBeforeBreaking: 5,
        durationOfBreak: TimeSpan.FromMinutes(1),
        onBreak: (exception, duration) =>
        {
            _logger.LogError("Circuit breaker opened for {Duration}s", duration.TotalSeconds);
        },
        onReset: () =>
        {
            _logger.LogInformation("Circuit breaker reset");
        }
    );
```

---

### نصيحة 3: استخدم Bulk Operations

```csharp
// ❌ بطيء
foreach (var review in reviews)
{
    _repo.Add(review);
    await _context.SaveChangesAsync(); // ❌ كل مرة!
}

// ✅ سريع
_repo.AddRange(reviews);
await _context.SaveChangesAsync(); // ✅ مرة واحدة
```

---

### نصيحة 4: استخدم Pagination في الـ Queries

```csharp
public record GetReviewsQuery(
    int PageNumber = 1,
    int PageSize = 20
) : IRequest<PaginatedResult<Review>>;

public async Task<PaginatedResult<Review>> Handle(...)
{
    var query = _context.Reviews
        .Where(r => r.IsProcessed == false)
        .OrderByDescending(r => r.CreatedAt);
    
    var totalCount = await query.CountAsync();
    
    var items = await query
        .Skip((request.PageNumber - 1) * request.PageSize)
        .Take(request.PageSize)
        .ToListAsync();
    
    return new PaginatedResult<Review>
    {
        Items = items,
        TotalCount = totalCount,
        PageNumber = request.PageNumber,
        PageSize = request.PageSize
    };
}
```

---

### نصيحة 5: استخدم IMemoryCache للبيانات المتكررة

```csharp
public async Task<List<Location>> GetActiveLocations()
{
    const string cacheKey = "active_locations";
    
    if (!_memoryCache.TryGetValue(cacheKey, out List<Location> locations))
    {
        locations = await _repo.GetAllAsync(l => l.IsActive);
        
        _memoryCache.Set(
            cacheKey,
            locations,
            new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(30),
                Priority = CacheItemPriority.High
            }
        );
    }
    
    return locations;
}
```

---

### نصيحة 6: استخدم Structured Logging

```csharp
// ❌ سيء
_logger.LogInformation($"Processing location {locationId} with {reviewCount} reviews");

// ✅ جيد
_logger.LogInformation(
    "Processing location {LocationId} with {ReviewCount} reviews",
    locationId,
    reviewCount
);
```

**الفائدة:**
- يمكن البحث في Logs بسهولة
- يمكن عمل Statistics
- Integration مع ELK, Seq, Application Insights

---

### نصيحة 7: استخدم FluentValidation

```csharp
public class SaveReviewsCommandValidator : AbstractValidator<SaveReviewsCommand>
{
    public SaveReviewsCommandValidator()
    {
        RuleFor(x => x.LocationId)
            .GreaterThan(0)
            .WithMessage("LocationId must be greater than 0");
        
        RuleFor(x => x.Reviews)
            .NotEmpty()
            .WithMessage("Reviews list cannot be empty")
            .Must(reviews => reviews.Count <= 1000)
            .WithMessage("Cannot save more than 1000 reviews at once");
        
        RuleForEach(x => x.Reviews)
            .SetValidator(new ReviewDtoValidator());
    }
}

public class ReviewDtoValidator : AbstractValidator<ReviewDto>
{
    public ReviewDtoValidator()
    {
        RuleFor(x => x.Rating)
            .InclusiveBetween(1, 5)
            .WithMessage("Rating must be between 1 and 5");
        
        RuleFor(x => x.Comment)
            .MaximumLength(1000)
            .WithMessage("Comment cannot exceed 1000 characters");
    }
}
```

---

### نصيحة 8: استخدم Health Checks

```csharp
// Startup
builder.Services.AddHealthChecks()
    .AddNpgSql(connectionString, name: "database")
    .AddRabbitMQ(rabbitConnectionString, name: "rabbitmq")
    .AddRedis(redisConnectionString, name: "redis")
    .AddUrlGroup(new Uri("https://scraper-api.com/health"), name: "scraper-api");

// Endpoint
app.MapHealthChecks("/health", new HealthCheckOptions
{
    ResponseWriter = UIResponseWriter.WriteHealthCheckUIResponse
});
```

**الفائدة:**
- مراقبة صحة النظام
- Integration مع Kubernetes, Docker
- التنبيه عند توقف خدمة

---

### نصيحة 9: استخدم Specification Pattern للـ Complex Queries

```csharp
public interface ISpecification<T>
{
    Expression<Func<T, bool>> Criteria { get; }
    List<Expression<Func<T, object>>> Includes { get; }
}

public class UnprocessedReviewsSpecification : ISpecification<Review>
{
    public Expression<Func<Review, bool>> Criteria =>
        r => r.IsProcessed == false 
        && r.CreatedAt >= DateTime.UtcNow.AddDays(-7);
    
    public List<Expression<Func<Review, object>>> Includes =>
        new()
        {
            r => r.Location,
            r => r.Customer
        };
}

// Usage
var spec = new UnprocessedReviewsSpecification();
var reviews = await _repo.GetAllAsync(spec);
```

---

### نصيحة 10: استخدم MediatR Pipeline Behaviors

```csharp
// Logging Behavior
public class LoggingBehavior<TRequest, TResponse> 
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    private readonly ILogger<LoggingBehavior<TRequest, TResponse>> _logger;
    
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        var requestName = typeof(TRequest).Name;
        
        _logger.LogInformation("Handling {RequestName}", requestName);
        
        var stopwatch = Stopwatch.StartNew();
        var response = await next();
        stopwatch.Stop();
        
        _logger.LogInformation(
            "Handled {RequestName} in {ElapsedMs}ms",
            requestName,
            stopwatch.ElapsedMilliseconds
        );
        
        return response;
    }
}

// Validation Behavior
public class ValidationBehavior<TRequest, TResponse> 
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    private readonly IEnumerable<IValidator<TRequest>> _validators;
    
    public async Task<TResponse> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> next,
        CancellationToken cancellationToken)
    {
        if (_validators.Any())
        {
            var context = new ValidationContext<TRequest>(request);
            
            var validationResults = await Task.WhenAll(
                _validators.Select(v => v.ValidateAsync(context, cancellationToken))
            );
            
            var failures = validationResults
                .SelectMany(r => r.Errors)
                .Where(f => f != null)
                .ToList();
            
            if (failures.Any())
            {
                throw new ValidationException(failures);
            }
        }
        
        return await next();
    }
}

// Registration
services.AddMediatR(cfg =>
{
    cfg.RegisterServicesFromAssembly(Assembly.GetExecutingAssembly());
    cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(LoggingBehavior<,>));
    cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));
});
```

---

## 🎯 Best Practices

### 1. Error Handling
```csharp
// ✅ جيد - معالجة محددة
try
{
    await ProcessReviews();
}
catch (HttpRequestException ex)
{
    _logger.LogError(ex, "HTTP error connecting to scraper API");
    // إعادة محاولة أو تنبيه
}
catch (JsonException ex)
{
    _logger.LogError(ex, "JSON parsing error");
    // تسجيل البيانات الخاطئة
}
catch (Exception ex)
{
    _logger.LogError(ex, "Unexpected error");
    throw;
}
```

### 2. Async/Await
```csharp
// ❌ سيء
public void SaveReviews()
{
    _repo.AddRange(reviews);
    _context.SaveChanges(); // Blocking!
}

// ✅ جيد
public async Task SaveReviewsAsync()
{
    _repo.AddRange(reviews);
    await _context.SaveChangesAsync(); // Non-blocking
}
```

### 3. Cancellation Tokens
```csharp
public async Task<List<Review>> GetReviewsAsync(
    CancellationToken cancellationToken = default)
{
    return await _context.Reviews
        .Where(r => r.IsActive)
        .ToListAsync(cancellationToken); // ✅ Pass it!
}
```

### 4. Configuration
```csharp
// ❌ سيء
var apiKey = "hardcoded-api-key";

// ✅ جيد
var apiKey = _configuration["Jahez:ApiKey"];
// أو
var settings = _configuration.GetSection("Jahez").Get<JahezSettings>();
```

### 5. Dependency Injection
```csharp
// ❌ سيء
public class MyService
{
    private readonly MyRepo _repo = new MyRepo(); // ❌ No!
}

// ✅ جيد
public class MyService
{
    private readonly IMyRepo _repo;
    
    public MyService(IMyRepo repo) // ✅ DI
    {
        _repo = repo;
    }
}
```

---

## 📚 مصادر إضافية

### كتب موصى بها
- Clean Architecture (Robert C. Martin)
- Domain-Driven Design (Eric Evans)
- Enterprise Integration Patterns (Gregor Hohpe)

### مواقع مفيدة
- [Microsoft Docs - ASP.NET Core](https://docs.microsoft.com/aspnet/core)
- [RabbitMQ Tutorials](https://www.rabbitmq.com/getstarted.html)
- [Martin Fowler's Blog](https://martinfowler.com)

### Courses
- Pluralsight: "Clean Architecture: Patterns, Practices, and Principles"
- Udemy: "RabbitMQ: Messaging with .NET"
- Microsoft Learn: "ASP.NET Core Learning Path"

---

**💡 نصيحة أخيرة:** 
لا تحاول تطبيق كل الـ Patterns مرة واحدة. ابدأ بسيط ثم حسّن تدريجياً. 
Remember: **KISS** (Keep It Simple, Stupid) و **YAGNI** (You Aren't Gonna Need It)! 🚀
