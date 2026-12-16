FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source
COPY backend/RentalCars.Api/Rentalcars.api.csproj backend/RentalCars.Api/
RUN dotnet restore backend/RentalCars.Api/Rentalcars.api.csproj
COPY backend/RentalCars.Api/ backend/RentalCars.Api/
RUN dotnet publish backend/RentalCars.Api/Rentalcars.api.csproj -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /out .
USER root
RUN mkdir -p /app/App_Data/licenses /app/wwwroot/uploads && chown -R $APP_UID /app/App_Data /app/wwwroot/uploads
USER $APP_UID
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
VOLUME ["/app/App_Data", "/app/wwwroot/uploads"]
ENTRYPOINT ["dotnet", "RentalCars.Api.dll"]
