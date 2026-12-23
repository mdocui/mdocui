Here’s an illustrative Q3 sales dashboard for a small shoe shop, covering **July through September**. All figures are sample data.

{% card title="Q3 Sales Dashboard" variant="elevated" %}
{% grid cols=4 gap="md" %}
{% stat label="Total Revenue" value="$48,620" change="+12.4% vs Q2" trend="up" /%}
{% stat label="Orders" value="590" change="+9.3% vs Q2" trend="up" /%}
{% stat label="Avg. Order Value" value="$82.41" change="+2.8% vs Q2" trend="up" /%}
{% stat label="Gross Margin" value="53.8%" change="+1.6 pts vs Q2" trend="up" /%}
{% /grid %}

{% divider /%}

{% chart type="bar" labels=["July","August","September"] values=[14850,15970,17800] title="Monthly Revenue ($)" /%}
{% /card %}

{% card title="Top Products by Revenue" %}
{% table headers=["Rank","Product","Category","Pairs Sold","Revenue","Revenue Share"] rows=[["1","Cloudstep Runner","Running","128","$10,240","21.1%"],["2","Everyday Leather Loafer","Casual","74","$8,140","16.7%"],["3","TrailGrip Hiker","Outdoor","61","$7,320","15.1%"],["4","Canvas Court Sneaker","Lifestyle","105","$6,300","13.0%"],["5","ComfortWalk Sandal","Sandals","88","$4,400","9.0%"]] caption="Top five products generated $36,400, or 74.9% of Q3 revenue." /%}
{% /card %}

{% callout type="success" title="Q3 takeaway" %}
Revenue increased every month, with September reaching **$17,800**—up **19.9%** from July. The **Cloudstep Runner** was the quarter’s strongest product, contributing more than one-fifth of total revenue.
{% /callout %}