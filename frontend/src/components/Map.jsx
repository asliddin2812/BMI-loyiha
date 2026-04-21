import { useEffect, useRef, useMemo, useState } from 'react';

export default function Map({ points = [], className = "" }) {
    const mapRef = useRef(null);
    const googleMapRef = useRef(null);
    const markersRef = useRef([]);
    const directionsRendererRef = useRef(null);
    const infoWindowRef = useRef(null);
    const mapListenersRef = useRef([]);
    const lastPersonIdRef = useRef(null);
    const shouldAutoFitRef = useRef(true);

    const [isGoogleLoaded, setIsGoogleLoaded] = useState(false);

    useEffect(() => {
        let timeoutId;

        const checkGoogle = () => {
            if (window.google && window.google.maps) {
                setIsGoogleLoaded(true);
            } else {
                timeoutId = setTimeout(checkGoogle, 300);
            }
        };

        checkGoogle();

        return () => {
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, []);

    const validPoints = useMemo(() => {
        return points
            .filter(
                (p) =>
                    typeof p.latitude === "number" &&
                    typeof p.longitude === "number" &&
                    !Number.isNaN(p.latitude) &&
                    !Number.isNaN(p.longitude)
            )
            .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    }, [points]);

    useEffect(() => {
        if (!mapRef.current || !isGoogleLoaded || googleMapRef.current) return;

        const google = window.google;

        googleMapRef.current = new google.maps.Map(mapRef.current, {
            center: { lat: 41.2995, lng: 69.2401 },
            zoom: 15,
            mapId: 'DEMO_MAP_ID',
            disableDefaultUI: false,
            zoomControl: true,
            scrollwheel: true,
            gestureHandling: 'greedy',
            styles: [
                {
                    featureType: "poi",
                    elementType: "labels",
                    stylers: [{ visibility: "off" }]
                }
            ]
        });

        infoWindowRef.current = new google.maps.InfoWindow();

        const dragListener = googleMapRef.current.addListener("dragstart", () => {
            shouldAutoFitRef.current = false;
        });

        const zoomListener = googleMapRef.current.addListener("zoom_changed", () => {
            shouldAutoFitRef.current = false;
        });

        mapListenersRef.current.push(dragListener, zoomListener);

        return () => {
            mapListenersRef.current.forEach((listener) => listener?.remove?.());
            mapListenersRef.current = [];
        };
    }, [isGoogleLoaded]);

    useEffect(() => {
        if (!googleMapRef.current || !isGoogleLoaded) return;

        const currentPersonId = points?.[0]?.person_id ?? null;

        if (currentPersonId !== lastPersonIdRef.current) {
            shouldAutoFitRef.current = true;
            lastPersonIdRef.current = currentPersonId;
        }
    }, [points, isGoogleLoaded]);

    useEffect(() => {
        if (!googleMapRef.current || !isGoogleLoaded) return;

        const google = window.google;
        const map = googleMapRef.current;
        const directionsService = new google.maps.DirectionsService();

        markersRef.current.forEach((marker) => marker.setMap(null));
        markersRef.current = [];

        if (infoWindowRef.current) {
            infoWindowRef.current.close();
        }

        if (directionsRendererRef.current) {
            directionsRendererRef.current.setDirections({ routes: [] });
            directionsRendererRef.current.setMap(null);
            directionsRendererRef.current = null;
        }

        if (validPoints.length === 0) return;

        const bounds = new google.maps.LatLngBounds();

        validPoints.forEach((point, idx) => {
            const position = { lat: point.latitude, lng: point.longitude };
            const isLast = idx === validPoints.length - 1;

            const marker = new google.maps.Marker({
                position,
                map,
                label: {
                    text: String(idx + 1),
                    color: "white",
                    fontWeight: "bold"
                },
                icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    fillColor: isLast ? "#ef4444" : "#3b82f6",
                    fillOpacity: 1,
                    strokeWeight: 2,
                    strokeColor: "white",
                    scale: 11
                },
                zIndex: isLast ? 1000 : 10
            });

            marker.addListener("mouseover", () => {
                const content = `
                    <div style="padding: 12px; min-width: 180px; border-radius: 12px; background: #ffffff; color: #1e293b; font-family: Inter, sans-serif; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);">
                        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px;">
                            <div style="width: 10px; height: 10px; border-radius: 50%; background: ${isLast ? '#ef4444' : '#3b82f6'};"></div>
                            <span style="font-weight: 800; font-size: 14px;">${point.camera_name || 'Kamera'}</span>
                        </div>
                        <div style="font-size: 12px; color: #475569; display: flex; align-items: center; gap: 4px; margin-bottom: 4px;">
                            <span>🕒</span>
                            <span>${point.timestamp ? new Date(point.timestamp).toLocaleTimeString('uz-UZ') : 'Vaqt yo‘q'}</span>
                        </div>
                        <div style="font-size: 11px; color: #64748b; line-height: 1.4; background: #f8fafc; padding: 6px; border-radius: 6px;">
                            📍 ${point.location || 'Manzil aniqlanmagan'}
                        </div>
                        <div style="margin-top: 8px; color: #10b981; font-weight: 700; font-size: 10px; text-align: right; text-transform: uppercase;">
                            Nuqta #${idx + 1} ${isLast ? '• Hozir shu yerda' : ''}
                        </div>
                    </div>
                `;

                infoWindowRef.current.setContent(content);
                infoWindowRef.current.open({
                    anchor: marker,
                    map
                });
            });

            marker.addListener("mouseout", () => {
                infoWindowRef.current.close();
            });

            markersRef.current.push(marker);
            bounds.extend(position);
        });

        if (validPoints.length > 1) {
            const origin = {
                lat: validPoints[0].latitude,
                lng: validPoints[0].longitude
            };

            const destination = {
                lat: validPoints[validPoints.length - 1].latitude,
                lng: validPoints[validPoints.length - 1].longitude
            };

            const waypoints = validPoints.slice(1, -1).map((p) => ({
                location: { lat: p.latitude, lng: p.longitude },
                stopover: true
            }));

            directionsRendererRef.current = new google.maps.DirectionsRenderer({
                map,
                suppressMarkers: true,
                polylineOptions: {
                    strokeColor: "#10b981",
                    strokeWeight: 5,
                    strokeOpacity: 0.8
                },
                preserveViewport: true
            });

            directionsService.route(
                {
                    origin,
                    destination,
                    waypoints,
                    travelMode: google.maps.TravelMode.WALKING,
                    optimizeWaypoints: false
                },
                (result, status) => {
                    if (status === "OK" && directionsRendererRef.current) {
                        directionsRendererRef.current.setDirections(result);
                    }
                }
            );
        }

        if (shouldAutoFitRef.current) {
            if (validPoints.length === 1) {
                map.setCenter({
                    lat: validPoints[0].latitude,
                    lng: validPoints[0].longitude
                });
                map.setZoom(17);
            } else {
                map.fitBounds(bounds);
            }

            shouldAutoFitRef.current = false;
        }
    }, [isGoogleLoaded, validPoints, points]);

    useEffect(() => {
        return () => {
            markersRef.current.forEach((marker) => marker.setMap(null));
            markersRef.current = [];

            if (directionsRendererRef.current) {
                directionsRendererRef.current.setMap(null);
                directionsRendererRef.current = null;
            }

            if (infoWindowRef.current) {
                infoWindowRef.current.close();
            }

            mapListenersRef.current.forEach((listener) => listener?.remove?.());
            mapListenersRef.current = [];
        };
    }, []);

    return (
        <div className={`w-full h-full min-h-[500px] relative rounded-3xl overflow-hidden shadow-2xl border-2 border-white/10 ${className}`}>
            <div ref={mapRef} className="w-full h-full" />

            <div className="pointer-events-none absolute top-20 right-4 z-[20] flex flex-col gap-2 sm:top-4 sm:right-16">
                <div className="bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-full shadow-lg border border-gray-200 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                    <span className="text-[10px] font-bold text-gray-700 uppercase tracking-tighter">
                        Live Route
                    </span>
                </div>
            </div>
        </div>
    );
}