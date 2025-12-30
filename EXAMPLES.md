# 🔧 أمثلة عملية للتطبيق

## مثال كامل: إضافة مصدر جديد (Jahez)

### الخطوة 1: إضافة SourceType

```csharp
// Domain/Enums/SourceType.cs
public enum SourceType
{
    Talabat = 1,
    Google = 2,
    Facebook = 3,
    Jahez = 4,          // ← جديد
    HungerStation = 5,
    Mrsool = 6,
    ToYou = 7
}
```

### الخطوة 2: إنشاء DTOs

```csharp
// Application/Features/Jahez/DTOs/JahezReviewResponse.cs
namespace API.Application.Features.Jahez.DTOs;

public class JahezReviewResponse
{
    [JsonPropertyName("success")]
    public bool Success { get; set; }
    
    [JsonPropertyName("data")]
    public JahezReviewData Data { get; set; }
}

public class JahezReviewData
{
    [JsonPropertyName("reviews")]
    public List<JahezReviewItem> Reviews { get; set; }
    
    [JsonPropertyName("total_count")]
    public int TotalCount { get; set; }
    
    [JsonPropertyName("average_rating")]
    public double AverageRating { get; set; }
}

public class JahezReviewItem
{
    [JsonPropertyName("id")]
    public string Id { get; set; }
    
    [JsonPropertyName("customer_name")]
    public string CustomerName { get; set; }
    
    [JsonPropertyName("rating")]
    public int Rating { get; set; }
    
    [JsonPropertyName("comment")]
    public string Comment { get; set; }
    
    [JsonPropertyName("review_date")]
    public DateTime ReviewDate { get; set; }
    
    [JsonPropertyName("order_id")]
    public string OrderId { get; set; }
}
```

### الخطوة 3: إنشاء Adapter Interface

```csharp
// Application/Interfaces/IReviewSourceAdapter.cs
namespace API.Application.Interfaces;

public interface IReviewSourceAdapter
{
    SourceType Source { get; }
    
    Task<List<UnifiedReview>> FetchReviewsAsync(
        string locationIdentifier,
        DateTime since,
        int limit,
        CancellationToken cancellationToken = default
    );
}

// Application/Models/UnifiedReview.cs
public class UnifiedReview
{
    public string CustomerName { get; set; }
    public int Rating { get; set; }
    public string Comment { get; set; }
    public DateTime ReviewDate { get; set; }
    public SourceType Source { get; set; }
    public string ExternalId { get; set; }
    public Dictionary<string, object> Metadata { get; set; }
}
```

### الخطوة 4: تنفيذ Jahez Adapter

```csharp
// Application/Features/Jahez/Adapters/JahezReviewAdapter.cs
namespace API.Application.Features.Jahez.Adapters;

public class JahezReviewAdapter : IReviewSourceAdapter
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<JahezReviewAdapter> _logger;
    private readonly IConfiguration _configuration;
    
    private const string DEFAULT_BASE_URL = "https://api.jahez.com/v1";
    private const string REVIEWS_ENDPOINT = "/restaurants/{locationId}/reviews";
    
    public SourceType Source => SourceType.Jahez;
    
    public JahezReviewAdapter(
        IHttpClientFactory httpClientFactory,
        ILogger<JahezReviewAdapter> logger,
        IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _logger = logger;
        _configuration = configuration;
    }
    
    public async Task<List<UnifiedReview>> FetchReviewsAsync(
        string locationIdentifier,
        DateTime since,
        int limit,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var baseUrl = _configuration["Jahez:BaseUrl"] ?? DEFAULT_BASE_URL;
            var apiKey = _configuration["Jahez:ApiKey"];
            
            if (string.IsNullOrEmpty(apiKey))
            {
                _logger.LogError("Jahez API Key is not configured");
                return new List<UnifiedReview>();
            }
            
            var httpClient = _httpClientFactory.CreateClient();
            httpClient.DefaultRequestHeaders.Add("X-API-Key", apiKey);
            httpClient.DefaultRequestHeaders.Add("Accept", "application/json");
            
            var endpoint = REVIEWS_ENDPOINT.Replace("{locationId}", locationIdentifier);
            var queryParams = new Dictionary<string, string>
            {
                ["since"] = since.ToString("yyyy-MM-dd"),
                ["limit"] = limit.ToString(),
                ["sort"] = "date_desc"
            };
            
            var queryString = string.Join("&", 
                queryParams.Select(kvp => $"{kvp.Key}={Uri.EscapeDataString(kvp.Value)}"));
            
            var fullUrl = $"{baseUrl}{endpoint}?{queryString}";
            
            _logger.LogInformation("Fetching Jahez reviews from: {Url}", fullUrl);
            
            var response = await httpClient.GetAsync(fullUrl, cancellationToken);
            response.EnsureSuccessStatusCode();
            
            var jsonResponse = await response.Content.ReadAsStringAsync(cancellationToken);
            var jahezResponse = JsonSerializer.Deserialize<JahezReviewResponse>(
                jsonResponse,
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true }
            );
            
            if (!jahezResponse.Success || jahezResponse.Data?.Reviews == null)
            {
                _logger.LogWarning("Jahez API returned unsuccessful response");
                return new List<UnifiedReview>();
            }
            
            var unifiedReviews = jahezResponse.Data.Reviews.Select(r => new UnifiedReview
            {
                CustomerName = r.CustomerName ?? "مجهول",
                Rating = r.Rating,
                Comment = r.Comment ?? string.Empty,
                ReviewDate = r.ReviewDate,
                Source = SourceType.Jahez,
                ExternalId = r.Id,
                Metadata = new Dictionary<string, object>
                {
                    ["order_id"] = r.OrderId ?? string.Empty,
                    ["fetched_at"] = DateTime.UtcNow
                }
            }).ToList();
            
            _logger.LogInformation(
                "Successfully fetched {Count} reviews from Jahez for location {LocationId}",
                unifiedReviews.Count,
                locationIdentifier
            );
            
            return unifiedReviews;
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "HTTP error fetching Jahez reviews for location {LocationId}", 
                locationIdentifier);
            return new List<UnifiedReview>();
        }
        catch (JsonException ex)
        {
            _logger.LogError(ex, "JSON parsing error for Jahez reviews");
            return new List<UnifiedReview>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error fetching Jahez reviews");
            return new List<UnifiedReview>();
        }
    }
}
```

### الخطوة 5: إنشاء Factory للـ Adapters

```csharp
// Application/Factories/ReviewSourceAdapterFactory.cs
namespace API.Application.Factories;

public class ReviewSourceAdapterFactory
{
    private readonly IEnumerable<IReviewSourceAdapter> _adapters;
    private readonly ILogger<ReviewSourceAdapterFactory> _logger;
    
    public ReviewSourceAdapterFactory(
        IEnumerable<IReviewSourceAdapter> adapters,
        ILogger<ReviewSourceAdapterFactory> logger)
    {
        _adapters = adapters;
        _logger = logger;
    }
    
    public IReviewSourceAdapter GetAdapter(SourceType source)
    {
        var adapter = _adapters.FirstOrDefault(a => a.Source == source);
        
        if (adapter == null)
        {
            _logger.LogError("No adapter found for source: {Source}", source);
            throw new InvalidOperationException($"No adapter registered for source: {source}");
        }
        
        _logger.LogDebug("Retrieved adapter for source: {Source}", source);
        return adapter;
    }
    
    public IEnumerable<SourceType> GetSupportedSources()
    {
        return _adapters.Select(a => a.Source).ToList();
    }
    
    public bool IsSourceSupported(SourceType source)
    {
        return _adapters.Any(a => a.Source == source);
    }
}
```

### الخطوة 6: تحديث LocationSource Entity

```csharp
// Domain/Entities/Client/LocationSource.cs
[Table("LocationSource", Schema = "Client")]
public class LocationSource : BaseEntity
{
    public long LocationID { get; set; }
    public SourceType Source { get; set; }
    
    /// <summary>
    /// External identifier in the source system
    /// Can be: Integer ID, String ID, UUID, etc.
    /// </summary>
    [MaxLength(100)]
    public string ExternalIdentifier { get; set; }
    
    /// <summary>
    /// Additional metadata specific to the source
    /// JSON column in PostgreSQL
    /// </summary>
    [Column(TypeName = "jsonb")]
    public Dictionary<string, string> Metadata { get; set; }
    
    public bool IsActive { get; set; } = true;
    public DateTime? LastSyncedAt { get; set; }
    
    // Navigation
    public virtual Location Location { get; set; }
}
```

### الخطوة 7: إنشاء Universal Orchestrator

```csharp
// Application/Features/Common/Reviews/Commands/UniversalReviewScraperOrchestrator.cs
namespace API.Application.Features.Common.Reviews.Commands;

public record UniversalReviewScraperOrchestrator(
    SourceType Source,
    int LimitPerRequest = 10,
    int MaxReviews = 100
) : IRequest<RequestResult<bool>>;

public class UniversalReviewScraperOrchestratorHandler 
    : IRequestHandler<UniversalReviewScraperOrchestrator, RequestResult<bool>>
{
    private readonly IMediator _mediator;
    private readonly ReviewSourceAdapterFactory _adapterFactory;
    private readonly IRepository<LocationSource> _locationSourceRepo;
    private readonly ILogger<UniversalReviewScraperOrchestratorHandler> _logger;
    
    public UniversalReviewScraperOrchestratorHandler(
        IMediator mediator,
        ReviewSourceAdapterFactory adapterFactory,
        IRepository<LocationSource> locationSourceRepo,
        ILogger<UniversalReviewScraperOrchestratorHandler> logger)
    {
        _mediator = mediator;
        _adapterFactory = adapterFactory;
        _locationSourceRepo = locationSourceRepo;
        _logger = logger;
    }
    
    public async Task<RequestResult<bool>> Handle(
        UniversalReviewScraperOrchestrator request,
        CancellationToken cancellationToken)
    {
        try
        {
            // التحقق من دعم المصدر
            if (!_adapterFactory.IsSourceSupported(request.Source))
            {
                _logger.LogError("Source {Source} is not supported", request.Source);
                return RequestResult<bool>.Failure(ErrorCode.SourceNotSupported);
            }
            
            // جلب كل المواقع المرتبطة بهذا المصدر
            var locationSources = await _locationSourceRepo.GetAllAsync(
                ls => ls.Source == request.Source && ls.IsActive,
                include: q => q.Include(ls => ls.Location)
            );
            
            if (locationSources.Count == 0)
            {
                _logger.LogInformation("No active locations found for source {Source}", request.Source);
                return RequestResult<bool>.Success(true);
            }
            
            _logger.LogInformation(
                "Processing {Count} locations for source {Source}",
                locationSources.Count,
                request.Source
            );
            
            int totalJobsEnqueued = 0;
            double delayIntervalMinutes = 0;
            
            if (locationSources.Count > 1)
            {
                delayIntervalMinutes = 30.0 / locationSources.Count;
            }
            
            foreach (var locationSource in locationSources)
            {
                try
                {
                    if (totalJobsEnqueued == 0)
                    {
                        // أول Job - تنفيذ فوري
                        BackgroundJob.Enqueue<IMediator>(mediator =>
                            mediator.Send(
                                new ProcessLocationReviewsCommand(
                                    locationSource.LocationID,
                                    locationSource.Source,
                                    locationSource.ExternalIdentifier,
                                    request.LimitPerRequest,
                                    request.MaxReviews
                                ),
                                cancellationToken
                            )
                        );
                    }
                    else
                    {
                        // Jobs التالية - مع تأخير لتوزيع الحمل
                        var delay = TimeSpan.FromMinutes(totalJobsEnqueued * delayIntervalMinutes);
                        BackgroundJob.Schedule<IMediator>(
                            mediator => mediator.Send(
                                new ProcessLocationReviewsCommand(
                                    locationSource.LocationID,
                                    locationSource.Source,
                                    locationSource.ExternalIdentifier,
                                    request.LimitPerRequest,
                                    request.MaxReviews
                                ),
                                cancellationToken
                            ),
                            delay
                        );
                    }
                    
                    totalJobsEnqueued++;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, 
                        "Error enqueueing job for location {LocationId}, source {Source}",
                        locationSource.LocationID,
                        locationSource.Source
                    );
                }
            }
            
            _logger.LogInformation(
                "Successfully enqueued {Count} jobs for source {Source}",
                totalJobsEnqueued,
                request.Source
            );
            
            return RequestResult<bool>.Success(true);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in UniversalReviewScraperOrchestrator for source {Source}", 
                request.Source);
            return RequestResult<bool>.Failure(ErrorCode.InternalServerError);
        }
    }
}
```

### الخطوة 8: إنشاء Command للمعالجة

```csharp
// Application/Features/Common/Reviews/Commands/ProcessLocationReviewsCommand.cs
public record ProcessLocationReviewsCommand(
    long LocationID,
    SourceType Source,
    string ExternalIdentifier,
    int LimitPerRequest = 10,
    int MaxReviews = 100
) : IRequest<RequestResult<bool>>;

public class ProcessLocationReviewsCommandHandler 
    : IRequestHandler<ProcessLocationReviewsCommand, RequestResult<bool>>
{
    private readonly ReviewSourceAdapterFactory _adapterFactory;
    private readonly IRepository<Review> _reviewRepo;
    private readonly IRepository<LocationSource> _locationSourceRepo;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<ProcessLocationReviewsCommandHandler> _logger;
    
    public ProcessLocationReviewsCommandHandler(
        ReviewSourceAdapterFactory adapterFactory,
        IRepository<Review> reviewRepo,
        IRepository<LocationSource> locationSourceRepo,
        IUnitOfWork unitOfWork,
        ILogger<ProcessLocationReviewsCommandHandler> logger)
    {
        _adapterFactory = adapterFactory;
        _reviewRepo = reviewRepo;
        _locationSourceRepo = locationSourceRepo;
        _unitOfWork = unitOfWork;
        _logger = logger;
    }
    
    public async Task<RequestResult<bool>> Handle(
        ProcessLocationReviewsCommand request,
        CancellationToken cancellationToken)
    {
        try
        {
            _logger.LogInformation(
                "Processing reviews for Location {LocationId}, Source {Source}, External ID {ExternalId}",
                request.LocationID,
                request.Source,
                request.ExternalIdentifier
            );
            
            // الحصول على Adapter المناسب
            var adapter = _adapterFactory.GetAdapter(request.Source);
            
            // جلب آخر تاريخ مزامنة
            var locationSource = await _locationSourceRepo.GetByIdAsync(
                ls => ls.LocationID == request.LocationID && ls.Source == request.Source
            );
            
            var since = locationSource?.LastSyncedAt ?? DateTime.UtcNow.AddDays(-7);
            
            // جلب الآراء من المصدر
            var unifiedReviews = await adapter.FetchReviewsAsync(
                locationIdentifier: request.ExternalIdentifier,
                since: since,
                limit: request.MaxReviews,
                cancellationToken: cancellationToken
            );
            
            if (unifiedReviews.Count == 0)
            {
                _logger.LogInformation(
                    "No new reviews found for Location {LocationId}, Source {Source}",
                    request.LocationID,
                    request.Source
                );
                return RequestResult<bool>.Success(true);
            }
            
            // تحويل إلى Review entities
            var reviewsToAdd = new List<Review>();
            
            foreach (var unifiedReview in unifiedReviews)
            {
                // التحقق من عدم وجود Review بنفس ExternalId
                var existingReview = await _reviewRepo.GetByIdAsync(
                    r => r.Source == request.Source 
                    && r.ExternalReviewId == unifiedReview.ExternalId
                );
                
                if (existingReview != null)
                {
                    _logger.LogDebug("Review {ExternalId} already exists, skipping", 
                        unifiedReview.ExternalId);
                    continue;
                }
                
                var review = new Review
                {
                    LocationID = request.LocationID,
                    Source = unifiedReview.Source,
                    ExternalReviewId = unifiedReview.ExternalId,
                    Rate = unifiedReview.Rating,
                    Feedback = unifiedReview.Comment,
                    ReviewerName = unifiedReview.CustomerName,
                    PublishedAt = unifiedReview.ReviewDate,
                    ReviewDate = DateOnly.FromDateTime(unifiedReview.ReviewDate),
                    ScrapedAt = DateTime.UtcNow,
                    Sentiment = DetermineSentiment(unifiedReview.Comment, unifiedReview.Rating),
                    IsProcessed = false,
                    CreatedBy = 0, // System
                    CreatedAt = DateTime.UtcNow
                };
                
                reviewsToAdd.Add(review);
            }
            
            if (reviewsToAdd.Count > 0)
            {
                await _unitOfWork.BeginTransactionAsync();
                
                try
                {
                    _reviewRepo.AddRange(reviewsToAdd);
                    await _unitOfWork.SaveChangesAsync(cancellationToken);
                    
                    // تحديث LastSyncedAt
                    if (locationSource != null)
                    {
                        locationSource.LastSyncedAt = DateTime.UtcNow;
                        _locationSourceRepo.Update(locationSource);
                        await _unitOfWork.SaveChangesAsync(cancellationToken);
                    }
                    
                    await _unitOfWork.CommitTransactionAsync();
                    
                    _logger.LogInformation(
                        "Successfully saved {Count} reviews for Location {LocationId}, Source {Source}",
                        reviewsToAdd.Count,
                        request.LocationID,
                        request.Source
                    );
                }
                catch
                {
                    await _unitOfWork.RollbackTransactionAsync();
                    throw;
                }
            }
            
            return RequestResult<bool>.Success(true);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, 
                "Error processing reviews for Location {LocationId}, Source {Source}",
                request.LocationID,
                request.Source
            );
            return RequestResult<bool>.Failure(ErrorCode.ProcessLocationReviewsFailed);
        }
    }
    
    private static string DetermineSentiment(string comment, int rating)
    {
        if (string.IsNullOrWhiteSpace(comment))
        {
            return rating <= 3 ? "Negative" : "Positive";
        }
        // يمكن إضافة Sentiment Analysis هنا
        return string.Empty;
    }
}
```

### الخطوة 9: تسجيل الخدمات

```csharp
// Extensions/ServiceExtensions.cs
public static class ServiceExtensions
{
    public static void ConfigureReviewAdapters(this IServiceCollection services)
    {
        // تسجيل كل Adapters
        services.AddScoped<IReviewSourceAdapter, TalabatReviewAdapter>();
        services.AddScoped<IReviewSourceAdapter, JahezReviewAdapter>();
        services.AddScoped<IReviewSourceAdapter, HungerStationReviewAdapter>();
        services.AddScoped<IReviewSourceAdapter, MrsoolReviewAdapter>();
        
        // تسجيل Factory
        services.AddScoped<ReviewSourceAdapterFactory>();
    }
}

// Program.cs
builder.Services.ConfigureReviewAdapters();
```

### الخطوة 10: إنشاء Scheduler

```csharp
// Application/Services/JahezReviewsScheduler.cs
public class JahezReviewsScheduler
{
    private readonly IMediator _mediator;
    private readonly ILogger<JahezReviewsScheduler> _logger;
    
    public JahezReviewsScheduler(
        IMediator mediator,
        ILogger<JahezReviewsScheduler> logger)
    {
        _mediator = mediator;
        _logger = logger;
    }
    
    [AutomaticRetry(Attempts = 3)]
    [JobDisplayName("Jahez Reviews Import Job")]
    public async Task Execute()
    {
        try
        {
            _logger.LogInformation("Starting Jahez reviews import job");
            
            var result = await _mediator.Send(
                new UniversalReviewScraperOrchestrator(
                    Source: SourceType.Jahez,
                    LimitPerRequest: 10,
                    MaxReviews: 100
                )
            );
            
            if (result.IsSuccess)
            {
                _logger.LogInformation("Jahez reviews import job completed successfully");
            }
            else
            {
                _logger.LogError("Jahez reviews import job failed: {Error}", result.ErrorCode);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in Jahez reviews import job");
            throw;
        }
    }
}

// Extensions/ScheduleHangfireJobs.cs
public static void ScheduleHangfireJobs(
    this WebApplication app,
    IConfiguration configuration)
{
    // Talabat - كل يوم 2 صباحاً
    RecurringJob.AddOrUpdate<TalabatRecentReviewsScheduler>(
        "talabat-reviews-import",
        x => x.Execute(),
        "0 2 * * *"
    );
    
    // Jahez - كل يوم 3 صباحاً
    RecurringJob.AddOrUpdate<JahezReviewsScheduler>(
        "jahez-reviews-import",
        x => x.Execute(),
        "0 3 * * *"
    );
    
    // HungerStation - كل يوم 4 صباحاً
    RecurringJob.AddOrUpdate<HungerStationReviewsScheduler>(
        "hungerstation-reviews-import",
        x => x.Execute(),
        "0 4 * * *"
    );
}
```

### الخطوة 11: Configuration

```json
// appsettings.Development.json
{
  "Jahez": {
    "BaseUrl": "https://api.jahez.com/v1",
    "ApiKey": "your-jahez-api-key-here",
    "RateLimit": {
      "RequestsPerMinute": 100
    }
  },
  "HungerStation": {
    "BaseUrl": "https://api.hungerstation.com/v2",
    "ClientId": "your-client-id",
    "ClientSecret": "your-client-secret",
    "RateLimit": {
      "RequestsPerMinute": 50
    }
  },
  "Mrsool": {
    "BaseUrl": "https://api.mrsool.co/v1",
    "ApiKey": "your-mrsool-api-key",
    "RateLimit": {
      "RequestsPerMinute": 60
    }
  }
}
```

## النتيجة النهائية

الآن لديك نظام موحد يدعم مصادر متعددة:

```csharp
// استخدام بسيط
var result = await _mediator.Send(
    new UniversalReviewScraperOrchestrator(
        Source: SourceType.Jahez,
        LimitPerRequest: 10,
        MaxReviews: 100
    )
);

// أو لكل المصادر
foreach (var source in Enum.GetValues<SourceType>())
{
    await _mediator.Send(
        new UniversalReviewScraperOrchestrator(source)
    );
}
```

## المميزات

✅ Adapter Pattern للمرونة
✅ Factory Pattern للحصول على Adapter مناسب
✅ موحد للتعامل مع مصادر مختلفة
✅ Rate Limiting لكل مصدر
✅ Error Handling شامل
✅ Logging تفصيلي
✅ Transaction Management
✅ Background Jobs مع Hangfire
✅ Scalable و Maintainable

## الخلاصة

هذا المثال الكامل يوضح كيف:
1. نضيف مصدر جديد بسهولة
2. نستخدم Design Patterns صحيحة
3. نحافظ على الكود منظم وقابل للصيانة
4. نتعامل مع اختلافات المصادر
