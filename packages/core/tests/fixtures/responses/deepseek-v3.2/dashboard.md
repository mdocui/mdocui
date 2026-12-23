Here’s your Q3 sales dashboard for the shoe shop. It includes key performance metrics, revenue trends by month, and top-selling products.

{% stack gap="lg" %}
{% card title="Q3 Key Performance" %}
{% grid cols=3 %}
{% stat label="Total Revenue" value="$14,850" change="+8%" trend="up" /%}
{% stat label="Units Sold" value="312" change="+4%" trend="up" /%}
{% stat label="Avg. Order Value" value="$47.60" change="+2%" trend="up" /%}
{% /grid %}
{% /card %}

{% card title="Q3 Revenue Trend" %}
{% chart type="bar" labels=["July", "August", "September"] values=[4650, 4800, 5400] title="Monthly Gross Revenue" /%}
{% progress value=15.3 label="This Revenue vs. Target ($12,850)" /%}
{% /card %}

{% card title="Top Products (Q3)" %}
{% table headers=["Product", "Units Sold", "Revenue"] rows=[["Hiking Boots", "142", "$6,392"], ["Classic Sneakers", "89", "$3,560"], ["Running Shoes", "81", "$3,645"]] /%}
{% /card %}

{% callout type="info" %}
**September Performance Note:** Revenue increased 12.5% month‑over‑month, driven by the launch of the new Hiking Boot line.
{% /callout %}
{% /stack %}

{% button-group direction="horizontal" %}
{% button action="send" variant="outline" label="Drill down into revenue details" /%}
{% button action="send" variant="outline" label="Show profit margins by product" /%}
{% /button-group %}