const searchForm = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchMessage = document.getElementById("search-message");
const searchButton = searchForm.querySelector('button[type="submit"]');
const resultsSection = document.querySelector(".results-section");
const cityResultsList = document.getElementById("city-results");

const currentWeatherSection = document.getElementById("current-weather-section");
const currentWeatherCard = document.getElementById("current-weather-card");

const currentCity = document.getElementById("current-city");
const currentCountry = document.getElementById("current-country");

const currentWeatherIcon = document.getElementById("current-weather-icon");
const currentWeatherDescription = document.getElementById("current-weather-description");

const currentTemperature = document.getElementById("current-temperature");
const apparentTemperature = document.getElementById("apparent-temperature");
const currentHumidity = document.getElementById("current-humidity");
const currentWindSpeed = document.getElementById("current-wind-speed");

const forecastSection = document.getElementById("forecast-section");
const forecastList = document.getElementById("forecast-list");

const unitToggle = document.getElementById("unit-toggle");
const temperatureUnitLabel = document.getElementById("temperature-unit");
const apparentTemperatureUnitLabel = document.getElementById("apparent-temperature-unit");

const recentCitiesSection = document.getElementById("recent-cities-section");
const recentCitiesList = document.getElementById("recent-cities-list");

// Store the cities returned by the Geocoding API
let cityResults = [];

// Store the selected city and its geographic information
let selectedCity = null;

// Store the weather data returned by the Forecast API
let weatherData = null;

// handle loading for 2 APIs
let isSearchLoading = false;
let isWeatherLoading = false;

// Store the user's preferred temperature unit
let temperatureUnit = loadTemperatureUnit();

let recentCities = loadRecentCities();

// Convert a weather code into its Persian description and icon
function getWeatherInfo(weatherCode) {
    switch (weatherCode) {
        case 0:
            return { description: "صاف", icon: "☀️" };

        case 1:
        case 2:
            return { description: "کمی ابری", icon: "🌤️" };

        case 3:
            return { description: "ابری", icon: "☁️" };

        case 45:
        case 48:
            return { description: "مه", icon: "🌫️" };

        case 51:
        case 53:
        case 55:
        case 56:
        case 57:
            return { description: "نم‌نم باران", icon: "🌦️" };

        case 61:
        case 63:
        case 65:
        case 66:
        case 67:
            return { description: "باران", icon: "🌧️" };

        case 71:
        case 73:
        case 75:
        case 77:
            return { description: "برف", icon: "❄️" };

        case 80:
        case 81:
        case 82:
            return { description: "رگبار باران", icon: "🌦️" };

        case 85:
        case 86:
            return { description: "رگبار برف", icon: "🌨️" };

        case 95:
        case 96:
        case 99:
            return { description: "رعد و برق", icon: "⛈️" };

        default:
            return { description: "نامشخص", icon: "❔" };
    }
}



// Convert a date string into its Persian weekday name
function getPersianWeekday(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString("fa-IR", {
        weekday: "long"
    });
}

// Format weather numbers using English digits
function formatWeatherNumber(value) {
    return Number(value).toLocaleString("en-US", {
        maximumFractionDigits: 1
    });
}

// Read the saved temperature unit
function loadTemperatureUnit() {
    try {
        if (localStorage.getItem("temperatureUnit") === "°F") {
            return "°F";
        }
    } catch (error) {
        // Use Celsius if localStorage is unavailable
    }

    return "°C";
}


// Load recently viewed cities from localStorage
function loadRecentCities() {
    try {
        const savedCities = localStorage.getItem("recentCities");

        if (savedCities) {
            const cities = JSON.parse(savedCities);

            if (Array.isArray(cities)) {
                return cities.slice(0, 5);
            }
        }
    } catch (error) {
        // Use an empty list if stored data is unavailable
    }

    return [];
}


// Store the five most recently viewed cities
function saveRecentCity(city) {
    recentCities = recentCities.filter((item) =>
        getWeatherCacheKey(item) !== getWeatherCacheKey(city)
    );

    recentCities.unshift(city);
    recentCities = recentCities.slice(0, 5);

    try {
        localStorage.setItem(
            "recentCities",
            JSON.stringify(recentCities)
        );
    } catch (error) {
        // Keep recent cities in memory if localStorage is unavailable
    }
}


// Create and display buttons for recently viewed cities
function renderRecentCities() {
    recentCitiesList.textContent = "";

    recentCities.forEach((city) => {
        const listItem = document.createElement("li");
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = city.name;

        // Open the selected city without a new geocoding request
        button.addEventListener("click", () => {
            if (isSearchLoading || isWeatherLoading) {
                return;
            }

            cityInput.value = city.name;
            selectCity(city);
        });

        listItem.append(button);
        recentCitiesList.append(listItem);
    });

    recentCitiesSection.hidden = recentCities.length === 0;
}

// Convert Celsius to the selected display unit
function getDisplayTemperature(celsius) {
    if (temperatureUnit === "°F") {
        return celsius * 9 / 5 + 32;
    }

    return celsius;
}

// Toggle the temperature unit and update the displayed weather
function toggleTemperatureUnit() {
    if (!weatherData || !selectedCity) {
        return;
    }

    if (temperatureUnit === "°C") {
        temperatureUnit = "°F";
    } else {
        temperatureUnit = "°C";
    }

    try {
        localStorage.setItem("temperatureUnit", temperatureUnit);
    } catch (error) {
        // The unit can still be changed without localStorage
    }

    renderCurrentWeather(selectedCity);
    renderForecast();
}


// Manage the loading states of both API requests
function setLoading(isLoading, requestType = "search") {
    if (requestType === "search") {
        isSearchLoading = isLoading;
    } else {
        isWeatherLoading = isLoading;
    }

    searchButton.disabled = isSearchLoading || isWeatherLoading;
}



// Cache validity duration: 30 minutes.
const WEATHER_CACHE_DURATION = 30 * 60 * 1000;

// Create a unique cache key using the city's coordinates
function getWeatherCacheKey(city) {
    return `weather_${city.latitude}_${city.longitude}`;
}

// Read cached weather data from localStorage
function readWeatherCache(city) {
    try {
        const savedValue = localStorage.getItem(
            getWeatherCacheKey(city)
        );

        if (!savedValue) {
            return null;
        }

        const cachedEntry = JSON.parse(savedValue);

        if (
            !cachedEntry ||
            !cachedEntry.data?.current ||
            !cachedEntry.data?.daily ||
            !Number.isFinite(cachedEntry.timestamp) ||
            cachedEntry.timestamp > Date.now()
        ) {
            return null;
        }

        return cachedEntry;

    } catch (error) {
        return null;
    }
}

// Save weather data and its retrieval time
function saveWeatherCache(city, data) {
    try {
        const cacheEntry = {
            data: data,
            timestamp: Date.now()
        };

        localStorage.setItem(
            getWeatherCacheKey(city),
            JSON.stringify(cacheEntry)
        );

    } catch (error) {
        // The application can still work without localStorage
    }
}

// Calculate how long ago the cached data was retrieved
function getCacheAgeText(timestamp) {
    const ageInMinutes = Math.floor(
        (Date.now() - timestamp) / 60000
    );

    if (ageInMinutes < 1) {
        return "کمتر از یک دقیقه پیش";
    }

    return `${ageInMinutes} دقیقه پیش`;
}


// Store the selected city and fetch its weather information
function selectCity(city) {
    selectedCity = city;

    resultsSection.hidden = true;
    cityResultsList.textContent = "";

    currentWeatherSection.hidden = true;
    forecastSection.hidden = true;
    forecastList.textContent = "";
    fetchWeather(city);
}


// Fetch weather data or use a valid cached response
async function fetchWeather(city) {
    setLoading(true, "weather");

    searchMessage.classList.remove("error");
    searchMessage.textContent =
        `در حال دریافت اطلاعات آب‌ و هوای ${city.name}...`;

    const cachedEntry = readWeatherCache(city);

    try {
        // Use cached data if it is less than 30 minutes old
        if (
            cachedEntry &&
            Date.now() - cachedEntry.timestamp < WEATHER_CACHE_DURATION
        ) {
            weatherData = cachedEntry.data;

            renderCurrentWeather(city);
            renderForecast();
            saveRecentCity(city);
            renderRecentCities();

            searchMessage.textContent =
                `اطلاعات ${city.name} از حافظه موقت بارگذاری شد؛ ${getCacheAgeText(cachedEntry.timestamp)}.`;

            return;
        }

        // Build the Forecast API request
        const params = new URLSearchParams({
            latitude: city.latitude,
            longitude: city.longitude,

            current:
                "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day",

            daily:
                "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",

            timezone: "auto",
            forecast_days: "7"
        });

        const url =
            `https://api.open-meteo.com/v1/forecast?${params}`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const data = await response.json();

        // Update the weather data and its cache
        weatherData = data;
        saveWeatherCache(city, data);

        renderCurrentWeather(city);
        renderForecast();
        // Update the recently viewed cities
        saveRecentCity(city);
        renderRecentCities();

        searchMessage.textContent =
            `اطلاعات آب‌ و هوای ${city.name} دریافت شد.`;

    } catch (error) {

        // Display old cached data if the API request fails
        if (cachedEntry) {
            weatherData = cachedEntry.data;

            renderCurrentWeather(city);
            renderForecast();
            saveRecentCity(city);
            renderRecentCities();

            searchMessage.textContent =
                `ارتباط با سرویس برقرار نشد؛ داده قدیمی ${city.name} نمایش داده شد (${getCacheAgeText(cachedEntry.timestamp)}).`;

        } else {
            searchMessage.textContent =
                "در دریافت اطلاعات آب ‌و هوا مشکلی پیش آمد. دوباره تلاش کنید.";
        }

        searchMessage.classList.add("error");

    } finally {
        setLoading(false, "weather");
    }
}



// Create and display buttons for the matching cities
function renderCityResults() {
    cityResultsList.textContent = "";
    cityResults.forEach((city) => {
        const listItem = document.createElement("li");
        const button = document.createElement("button");

        const locationDetails = [
            city.name,
            city.admin1,
            city.country
        ];

        const featureDetails = city.feature_code
            ? `نوع مکان: ${city.feature_code}`
            : "";

        button.type = "button";
        button.textContent = [
            ...locationDetails,
            featureDetails
        ].filter(Boolean).join("، ");

        button.addEventListener("click", () => {
            selectCity(city);
        });

        listItem.append(button);
        cityResultsList.append(listItem);
    });

    resultsSection.hidden = false;
}

// Handle form submission and search for the entered city
async function handleSearch(event) {
    event.preventDefault();
    const city = cityInput.value.trim();
    cityResults = [];
    selectedCity = null;
    weatherData = null;
    currentWeatherSection.hidden = true;
    forecastSection.hidden = true;

    resultsSection.hidden = true;
    cityResultsList.textContent = "";

    searchMessage.classList.remove("error");

    // Check for an empty city name.
    if (city === "") {
        searchMessage.textContent = " نام شهر را وارد کنید.";
        searchMessage.classList.add("error");
        return;
    }

    cityResults = [];
    searchMessage.classList.remove("error");
    searchMessage.textContent = "در حال جستجو...";

    setLoading(true);

    try {
        const params = new URLSearchParams({
            name: city,
            count: "5",
            language: "fa"
        });

        const url = `https://geocoding-api.open-meteo.com/v1/search?${params}`;
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const data = await response.json();

        
        // Store the matching cities returned by the API
        cityResults = data.results || [];

        // Handle the case where no cities were found
        if (cityResults.length === 0) {
            searchMessage.textContent = "شهری با این نام پیدا نشد.";
            searchMessage.classList.add("error");
            return;
        }

        // Automatically select the city when there is only one result
        if (cityResults.length === 1) {
            selectCity(cityResults[0]);
            return;
        }

        // Display the results when multiple cities are found
        renderCityResults();

        searchMessage.textContent =
            `${cityResults.length} نتیجه پیدا شد؛ شهر مورد نظر را انتخاب کنید.`;


    } catch (error) {
        searchMessage.textContent =
            "در دریافت نتایج جستجو مشکلی پیش آمد. دوباره تلاش کنید.";
        searchMessage.classList.add("error");

    } finally {
        setLoading(false);
    }
}



// Display the current weather information in the weather card
function renderCurrentWeather(city) {
    const current = weatherData.current;

    const weatherInfo = getWeatherInfo(current.weather_code);

    // Display the city and country
    currentCity.textContent = city.name;
    currentCountry.textContent = city.country;

    // Display the weather condition
    currentWeatherIcon.textContent = weatherInfo.icon;
    currentWeatherDescription.textContent = weatherInfo.description;

    // Display temperature and weather details
    currentTemperature.textContent = formatWeatherNumber(getDisplayTemperature(current.temperature_2m));
    apparentTemperature.textContent = formatWeatherNumber(getDisplayTemperature(current.apparent_temperature));
    currentHumidity.textContent = formatWeatherNumber(current.relative_humidity_2m);
    currentWindSpeed.textContent = formatWeatherNumber(current.wind_speed_10m);

    // Apply the night appearance when it is not daytime
    currentWeatherCard.classList.remove("is-night");


    // Update temperature units and the toggle button label
    temperatureUnitLabel.textContent = temperatureUnit;
    apparentTemperatureUnitLabel.textContent = temperatureUnit;

    unitToggle.textContent = temperatureUnit === "°C"
        ? "تبدیل به فارنهایت"
        : "تبدیل به سلسیوس";
        
    if (current.is_day === 0) {
        currentWeatherCard.classList.add("is-night");
    }

    // Show the current weather section.
    currentWeatherSection.hidden = false;
}



// Create a forecast detail element with its label, value, and unit
function createForecastDetail(label, value, className, unit) {
    const detail = document.createElement("div");
    detail.className = "forecast-detail";

    const term = document.createElement("dt");
    term.textContent = label;

    const description = document.createElement("dd");

    const valueElement = document.createElement("span");
    valueElement.className = className;
    valueElement.textContent = formatWeatherNumber(value);

    const valueWithUnit = document.createElement("bdi");
    valueWithUnit.dir = "ltr";

    const separator = unit === "%" ? "" : " ";

    valueWithUnit.append(valueElement, `${separator}${unit}`);
    
    description.append(valueWithUnit);

    detail.append(term, description);

    return detail;
}



// Render the 7-day weather forecast cards
function renderForecast() {
    const daily = weatherData.daily;

    forecastList.textContent = "";

    daily.time.forEach((date, index) => {
        const weatherInfo = getWeatherInfo(
            daily.weather_code[index]
        );

        const dayName = index === 0
            ? "امروز"
            : getPersianWeekday(date);

        // Create the forecast card
        const card = document.createElement("li");
        card.className = "forecast-card";

        // Create the day heading
        const dayHeading = document.createElement("h3");
        dayHeading.className = "forecast-day";
        dayHeading.textContent = dayName;

        // Create the weather condition section
        const condition = document.createElement("div");
        condition.className = "forecast-condition";

        const icon = document.createElement("span");
        icon.className = "forecast-icon";
        icon.textContent = weatherInfo.icon;

        const description = document.createElement("p");
        description.className = "forecast-description";
        description.textContent = weatherInfo.description;

        condition.append(icon, description);

        // Create the daily weather details
        const details = document.createElement("dl");
        details.className = "forecast-details";

        details.append(
            createForecastDetail(
                "بیشینه دما",
                getDisplayTemperature(daily.temperature_2m_max[index]),
                "forecast-max",
                temperatureUnit
            ),

            createForecastDetail(
                "کمینه دما",
                getDisplayTemperature(daily.temperature_2m_min[index]),
                "forecast-min",
                temperatureUnit
            ),

            createForecastDetail(
                "احتمال بارش",
                daily.precipitation_probability_max[index],
                "forecast-precipitation",
                "%"
            )
        );

        // Assemble and display the forecast card
        card.append(dayHeading, condition, details);
        forecastList.append(card);
    });

    forecastSection.hidden = false;
}

// Listen for search form submission
searchForm.addEventListener("submit", handleSearch);
// Listen for temperature unit changes
unitToggle.addEventListener("click", toggleTemperatureUnit);
// Display saved recent cities when the page loads
renderRecentCities();