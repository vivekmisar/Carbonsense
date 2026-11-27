from django.urls import path
from . import views

urlpatterns = [
    path("health",     views.health,       name="health"),
    path("v1/config",  views.config_view,  name="config"),
    path("v1/analyze", views.analyze_view, name="analyze"),
    path("v1/quick",   views.quick_view,   name="quick"),
]
