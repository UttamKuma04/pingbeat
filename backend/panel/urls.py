from django.urls import path, re_path

from . import views

app_name = 'panel'

urlpatterns = [
    path('unlock/', views.unlock),
    path('lock/', views.lock),
    path('overview/', views.overview),
    path('users/', views.users),
    path('users/unused/', views.unused_accounts),
    path('users/<int:pk>/', views.user_detail),
    path('activity/', views.activity),
    path('campaigns/', views.campaign_list),
    path('campaigns/<int:pk>/', views.campaign_detail),
    re_path(r'^campaigns/(?P<pk>\d{1,9})/(?P<action>test|send|stop|resume)/$', views.campaign_action),
    path('tables/', views.table_list),
    path('tables/<slug:table>/', views.table_rows),
    path('tables/<slug:table>/delete/', views.table_delete),
    path('query/', views.query),
]
